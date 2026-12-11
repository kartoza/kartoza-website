#!/bin/bash
set -e

# Default baseURL if not provided
BASE_URL="${BASE_URL:-/}"

echo "Building Hugo site with baseURL: $BASE_URL"

# Build Hugo site with runtime baseURL
cd /src

# Update baseURL in config.toml
sed -i "s|^baseURL = .*|baseURL = '$BASE_URL'|g" config.toml

hugo \
    --config config.toml,config/config.gh-pages.toml \
    --gc \
    --cleanDestinationDir

# Copy output to nginx
cp -r /src/public/* /usr/share/nginx/html/
chown -R www:www /usr/share/nginx/html

echo "Hugo build complete. Configuring nginx..."

# Create all required nginx directories in writable /tmp location
mkdir -p /tmp/nginx/conf.d \
         /tmp/nginx/client_body \
         /tmp/nginx/proxy \
         /tmp/nginx/fastcgi \
         /tmp/nginx/uwsgi \
         /tmp/nginx/scgi

# Prepare authentication - encode credentials as Base64 for Basic auth
# For gateway
GATEWAY_ERPNEXT_API_KEY="${GATEWAY_ERPNEXT_API_KEY:-dummy_key}"
GATEWAY_ERPNEXT_API_SECRET="${GATEWAY_ERPNEXT_API_SECRET:-dummy_secret}"
GATEWAY_ERPNEXT_API_URL="${GATEWAY_ERPNEXT_API_URL:-https://api.do.kartoza.com/erpnext/kartoza-website/api}"

export gateway_erpnext_api_auth_base64=$(echo -n "${GATEWAY_ERPNEXT_API_KEY}:${GATEWAY_ERPNEXT_API_SECRET}" | base64 -w 0)
export gateway_erpnext_api_url="${GATEWAY_ERPNEXT_API_URL}"
export gateway_erpnext_api_host=$(echo "${GATEWAY_ERPNEXT_API_URL}" | awk -F/ '{print $3}')

# Prepare authentication - encode credentials as Base64 for Basic auth
# For erp api
ERPNEXT_API_URL="${ERPNEXT_API_URL:-https://erp.kartoza.com/api}"
export erpnext_api_url="${ERPNEXT_API_URL}"
export erpnext_api_host=$(echo "${ERPNEXT_API_URL}" | awk -F/ '{print $3}')

# Sentry: off unless SENTRY_DSN is set. default.conf assigns these to the nginx
# $sentry_dsn / $sentry_environment variables that njs reads (deployment/nginx/njs/sentry-report.js).
# They're named *_value here (rather than matching the nginx variable name exactly) because
# envsubst replaces both $name and ${name} forms - using the same name would also rewrite
# the "set $sentry_dsn" variable reference itself, not just the value in quotes.
# sentry_script_src / sentry_connect_src extend the CSP header so the browser SDK
# (loaded from Sentry's CDN, see header.html) is actually allowed to run and report.
export sentry_dsn_value="${SENTRY_DSN:-}"
export sentry_environment_value="${SENTRY_ENVIRONMENT:-production}"
export sentry_script_src=""
export sentry_connect_src=""
if [ -n "${SENTRY_DSN:-}" ]; then
    SENTRY_INGEST_HOST=$(echo "${SENTRY_DSN}" | awk -F/ '{print $3}' | awk -F@ '{print $2}')
    export sentry_script_src="https://browser.sentry-cdn.com"
    export sentry_connect_src="https://${SENTRY_INGEST_HOST}"
fi

# Create temporary config with substituted variables in writable location
envsubst '${gateway_erpnext_api_auth_base64} ${gateway_erpnext_api_url} ${gateway_erpnext_api_host} ${erpnext_api_url} ${erpnext_api_host} ${sentry_dsn_value} ${sentry_environment_value} ${sentry_script_src} ${sentry_connect_src}' < /etc/nginx/templates/default.conf.template > /tmp/nginx/conf.d/default.conf

# Copy redirect rules (no envsubst needed - static config)
cp /etc/nginx/templates/redirects.conf /tmp/nginx/redirects.conf

echo "Starting nginx..."

# Start nginx
exec nginx -g "daemon off;"
