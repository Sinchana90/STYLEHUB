document.addEventListener("DOMContentLoaded", () => {
    if (window.StyleHub && typeof window.StyleHub.initAuthNav === "function") {
        return;
    }

    const authLinks = document.querySelector(".auth-links");
    if (!authLinks) return;

    const user = localStorage.getItem("stylehubUser");
    if (user) {
        const userData = JSON.parse(user);
        const firstLetter = (userData.name || "U").charAt(0).toUpperCase();

        authLinks.innerHTML = `
            <a href="account.html" class="nav-user-circle" title="${userData.name}">
                ${firstLetter}
            </a>
            <a href="#" class="nav-logout">Logout</a>
        `;

        const logoutLink = document.querySelector(".nav-logout");
        logoutLink.addEventListener("click", (event) => {
            event.preventDefault();
            localStorage.removeItem("stylehubUser");
            localStorage.removeItem("stylehubToken");
            window.location.href = "index.html";
        });
    }
});
