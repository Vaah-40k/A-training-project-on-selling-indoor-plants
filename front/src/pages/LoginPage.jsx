import { useState } from "react";
import "../assets/styles/Auth.css";

const initialForm = { email: "", password: "" };

const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const LoginPage = ({ onBack, onGoRegister }) => {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "", server: "" }));
  };

  const validateForm = () => {
    const nextErrors = {};
    const email = form.email.trim();

    if (!email) {
      nextErrors.email = "Введите email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Некорректный email";
    }

    if (!form.password) {
      nextErrors.password = "Введите пароль";
    } else if (form.password.length < 6) {
      nextErrors.password = "Минимум 6 символов";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || !validateForm()) return;

    setSubmitting(true);

    try {
      const response = await fetch("/api/autarization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      });
      const data = await readResponse(response);

      if (!data.isValidation) {
        return console.log(data);
      }

      localStorage.setItem("JWTtoken", data.token);
      setSubmitted(true);
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        server: error.message || "Не удалось выполнить вход",
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth__card">
        <button type="button" className="auth__back" onClick={onBack}>
          ← Вернуться в магазин
        </button>

        <h1 className="auth__title">Вход</h1>
        <p className="auth__subtitle">
          Войдите, чтобы управлять растениями и заказами.
        </p>

        {submitted ? (
          <div className="auth__success">✅ Вы вошли.</div>
        ) : (
          <form className="auth__form" onSubmit={handleSubmit} noValidate>
            <label className="auth__field">
              <span>Email</span>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
              />
              {errors.email && <em className="auth__error">{errors.email}</em>}
            </label>

            <label className="auth__field">
              <span>Пароль</span>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••"
                autoComplete="current-password"
              />
              {errors.password && (
                <em className="auth__error">{errors.password}</em>
              )}
            </label>

            {errors.server && <em className="auth__error">{errors.server}</em>}

            <button
              type="submit"
              className="btn btn--dark auth__submit"
              disabled={submitting}
            >
              {submitting ? "Входим..." : "Войти"}
            </button>
          </form>
        )}

        <p className="auth__switch">
          Нет аккаунта?{" "}
          <button type="button" className="auth__link" onClick={onGoRegister}>
            Зарегистрироваться
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
