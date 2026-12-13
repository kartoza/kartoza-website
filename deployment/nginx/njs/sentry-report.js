// Reports nginx-level error responses (404, 429, 405, 5xx) to Sentry, for failures that
// never reach the browser's JS (e.g. a full-page 502 when the ERPNext backend is down).
// Fire-and-forget: the Sentry POST runs via ngx.fetch without blocking the response that's
// served to the client. No-ops entirely when $sentry_dsn is unset (see entrypoint.sh).
//
// Requires: nginx-mod-http-js, a `resolver` directive, and `js_fetch_trusted_certificate`
// pointing at a CA bundle (see nginx.conf) — ngx.fetch does its own DNS/TLS and doesn't
// inherit the system resolver or trust store.

var fs = require("fs");

function parseDsn(dsn) {
    var match = /^(https?):\/\/([^@]+)@([^/]+)\/(.+)$/.exec(dsn);
    if (!match) return null;
    return {
        scheme: match[1],
        publicKey: match[2],
        host: match[3],
        projectId: match[4],
    };
}

function notifySentry(r, level) {
    var dsn = r.variables.sentry_dsn;
    if (!dsn) return;

    var parsed = parseDsn(dsn);
    if (!parsed) {
        r.error("sentry-report: could not parse SENTRY_DSN");
        return;
    }

    // $request_uri (unlike r.uri) is the URI the client actually requested, unaffected by
    // the internal error_page redirect that routed this request to this handler.
    var status = r.variables.status;
    var requestUri = r.variables.request_uri;
    var event = {
        message: "nginx " + status + " " + r.variables.request_method + " " + requestUri,
        level: level,
        logger: "nginx",
        platform: "other",
        timestamp: new Date().toISOString(),
        server_name: r.variables.hostname,
        environment: r.variables.sentry_environment || "production",
        tags: { status_code: status },
        extra: {
            method: r.variables.request_method,
            uri: requestUri,
            remote_addr: r.variables.remote_addr,
            upstream_status: r.variables.upstream_status || "",
            upstream_addr: r.variables.upstream_addr || "",
            request_id: r.variables.request_id || "",
        },
        request: {
            url: r.variables.scheme + "://" + r.variables.host + requestUri,
            method: r.variables.request_method,
        },
    };

    var ingestUrl = parsed.scheme + "://" + parsed.host + "/api/" + parsed.projectId + "/store/";

    ngx.fetch(ingestUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Sentry-Auth": "Sentry sentry_version=7, sentry_client=nginx-njs/1.0, sentry_key=" + parsed.publicKey,
        },
        body: JSON.stringify(event),
    }).then(function (reply) {
        if (reply.status >= 400) {
            r.error("sentry-report: ingest responded with " + reply.status);
        }
    }).catch(function (e) {
        r.error("sentry-report: fetch failed: " + e.message);
    });
}

// Falls back to an empty body (still with the correct status) if the static file is
// missing, rather than failing the request over a reporting concern.
function serveStaticFile(r, path, status) {
    try {
        var body = fs.readFileSync(r.variables.document_root + path, "utf8");
        r.headersOut["Content-Type"] = "text/html; charset=utf-8";
        r.return(status, body);
    } catch (e) {
        r.return(status, "");
    }
}

function report404(r) {
    notifySentry(r, "warning");
    serveStaticFile(r, "/404.html", 404);
}

function report50x(r) {
    notifySentry(r, "error");
    serveStaticFile(r, "/50x.html", Number(r.variables.status));
}

function report429(r) {
    notifySentry(r, "warning");
    r.headersOut["Content-Type"] = "text/plain; charset=utf-8";
    r.return(429, "429 Too Many Requests\n");
}

function report405(r) {
    notifySentry(r, "warning");
    r.headersOut["Content-Type"] = "text/plain; charset=utf-8";
    r.return(405, "405 Not Allowed\n");
}

export default { report404, report50x, report429, report405 };
