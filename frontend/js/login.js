
const LOGIN_API = "https://stylehub-backend-fg8b.onrender.com/api/auth/login";

const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-btn");
const emailInput = document.getElementById("login-email");
const rememberCheckbox = document.getElementById("remember-me");
const forgotLink = document.getElementById("forgot-password-link");

// Pre-fill remembered email if saved
const rememberedEmail = localStorage.getItem("stylehubRememberEmail");
if (rememberedEmail && emailInput) {
    emailInput.value = rememberedEmail;
    if (rememberCheckbox) rememberCheckbox.checked = true;
}

if (forgotLink) {
    forgotLink.addEventListener("click", function (event) {
        event.preventDefault();
        loginMessage.textContent = "Please contact support@stylehub.com to reset a forgotten password, or update your password from My Account once signed in.";
        loginMessage.className = "auth-message";
        loginMessage.style.color = "#7D556F";
    });
}

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = document.getElementById("login-password").value;

    loginMessage.textContent = "";
    loginMessage.style.color = "";
    loginMessage.className = "auth-message";

    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";

    try {
        const response = await fetch(LOGIN_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        // SAVE LOGIN DETAILS
        localStorage.setItem("stylehubToken", data.token);
        localStorage.setItem("stylehubUser", JSON.stringify(data.user));

        if (rememberCheckbox && rememberCheckbox.checked) {
            localStorage.setItem("stylehubRememberEmail", email);
        } else {
            localStorage.removeItem("stylehubRememberEmail");
        }

        loginMessage.textContent = "Login successful! Welcome, " + data.user.name;
        loginMessage.classList.add("success");

        const params = new URLSearchParams(window.location.search);
        const redirectTarget = params.get("redirect");
        const safeTarget =
            redirectTarget && !redirectTarget.startsWith("http") && !redirectTarget.startsWith("//")
                ? redirectTarget
                : (data.user.role === "admin" ? "admin-dashboard.html" : "index.html");

        setTimeout(() => {
            window.location.href = safeTarget;
        }, 1000);

    } catch (error) {
        loginMessage.textContent = error.message;
        loginMessage.classList.add("error");
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Login";
    }
});
