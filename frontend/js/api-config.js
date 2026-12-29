(function (window) {
    const hostname = window.location.hostname;
    const isLocalNetworkHost =
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.endsWith(".local") ||
        !hostname.includes(".") ||
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(hostname);

    window.STYLEHUB_API_ORIGIN = isLocalNetworkHost
        ? `http://${hostname}:5000`
        : "https://stylehub-backend-fg8b.onrender.com";
})(window);
