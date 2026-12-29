
const SIGNUP_API = "https://stylehub-backend-fg8b.onrender.com/api/auth/signup";

const signupForm = document.getElementById("signup-form");
const signupMessage = document.getElementById("signup-message");
const signupButton = document.getElementById("signup-btn");

signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("signup-confirm-password").value;

    signupMessage.textContent = "";
    signupMessage.className = "auth-message";

    // CHECK PASSWORD MATCH
    if (password !== confirmPassword) {
        signupMessage.textContent = "Passwords do not match.";
        signupMessage.classList.add("error");
        return;
    }

    // CHECK PASSWORD LENGTH
    if (password.length < 8) {
        signupMessage.textContent = "Password must be at least 8 characters long.";
        signupMessage.classList.add("error");
        return;
    }

    signupButton.disabled = true;
    signupButton.textContent = "Creating Account...";

    try {
        const response = await fetch(SIGNUP_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Signup failed.");
        }

        signupMessage.textContent = "Account created successfully! Redirecting to login...";
        signupMessage.classList.add("success");

        signupForm.reset();

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

    } catch (error) {
        signupMessage.textContent = error.message;
        signupMessage.classList.add("error");
    } finally {
        signupButton.disabled = false;
        signupButton.textContent = "Create Account";
    }
});
