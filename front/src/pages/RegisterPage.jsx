import { useState } from "react";
import { jwtDecode } from "jwt-decode";
import { useCart } from "../context/CartContext";
import "../assets/styles/Auth.css";

const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirm: "",
};

const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const RegisterPage = ({ onBack, onGoLogin, onRegistrationSuccess }) => {
  const { items, clearCart } = useCart();
  const [form, setForm] = useState(INITIAL_FORM);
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
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (!name) nextErrors.name = "Введите имя";
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      nextErrors.email = "Введите корректную электронную почту";
    }
    if (!phone) nextErrors.phone = "Введите номер телефона";
    if (form.password.length < 6) {
      nextErrors.password = "Пароль должен содержать не менее 6 символов";
    }
    if (form.confirm !== form.password) {
      nextErrors.confirm = "Пароли не совпадают";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const transferGuestCart = async (token) => {
    if (items.length === 0) return;

    const tokenPayload = jwtDecode(token);
    const userId = tokenPayload?.id_user ?? tokenPayload?.id;

    if (userId == null) {
      throw new Error(
        "Регистрация прошла, но в токене не найден ID пользователя. Корзина пока не перенесена.",
      );
    }

    for (const item of items) {
      const response = await fetch("/api/update_user_basket", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_user: userId,
          id_plant: item.id,
          delta: item.qty,
        }),
      });
      const data = await readResponse(response);

      if (
        !response.ok ||
        data.isValidation === false ||
        data.success === false
      ) {
        throw new Error(
          data.message || `Не удалось перенести товар «${item.name}» в аккаунт`,
        );
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || !validateForm()) return;

    setSubmitting(true);
    setErrors({});

    try {
      const response = await fetch("/api/regisration_user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
          repeat_password: form.confirm,
        }),
      });
      const data = await readResponse(response);

      if (!response.ok || !data.isValidation || !data.token) {
        const validationMessage = Array.isArray(data.error)
          ? data.error.join("; ")
          : data.message || data.error;
        throw new Error(
          validationMessage || "Не удалось зарегистрировать пользователя",
        );
      }

      // Сначала переносим гостевую корзину. Токен и локальную корзину
      // сохраняем только после успешного переноса всех товаров.
      await transferGuestCart(data.token);

      localStorage.setItem("JWTtoken", data.token);
      localStorage.removeItem("guestCart");
      clearCart();

      setSubmitted(true);
      onRegistrationSuccess?.();
    } catch (error) {
      console.error("Ошибка регистрации:", error);
      setErrors((previous) => ({
        ...previous,
        server: error.message || "Произошла ошибка при регистрации",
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

        <h1 className="auth__title">Регистрация</h1>
        <p className="auth__subtitle">
          Присоединяйтесь к GreenNest и привнесите природу домой.
        </p>

        {submitted ? (
          <div className="auth__success">
            Аккаунт создан. Перенаправляем в корзину...
          </div>
        ) : (
          <form className="auth__form" onSubmit={handleSubmit} noValidate>
            <label className="auth__field">
              <span>Имя</span>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Иван Зелёный"
                autoComplete="name"
              />
              {errors.name && <em className="auth__error">{errors.name}</em>}
            </label>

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
              <span>Phone</span>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="+7999-999-99-99"
                autoComplete="tel"
              />
              {errors.phone && <em className="auth__error">{errors.phone}</em>}
            </label>

            <label className="auth__field">
              <span>Пароль</span>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••"
                autoComplete="new-password"
              />
              {errors.password && (
                <em className="auth__error">{errors.password}</em>
              )}
            </label>

            <label className="auth__field">
              <span>Повторите пароль</span>
              <input
                type="password"
                name="confirm"
                value={form.confirm}
                onChange={handleChange}
                placeholder="••••••"
                autoComplete="new-password"
              />
              {errors.confirm && (
                <em className="auth__error">{errors.confirm}</em>
              )}
            </label>

            {errors.server && <em className="auth__error">{errors.server}</em>}

            <button
              type="submit"
              className="btn btn--dark auth__submit"
              disabled={submitting}
            >
              {submitting ? "Создаём аккаунт..." : "Создать аккаунт"}
            </button>
          </form>
        )}

        <p className="auth__switch">
          Уже есть аккаунт?{" "}
          <button type="button" className="auth__link" onClick={onGoLogin}>
            Войти
          </button>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
