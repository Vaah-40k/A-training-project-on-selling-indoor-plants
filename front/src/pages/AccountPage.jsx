import { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../assets/styles/Account.css";
import { jwtDecoded } from "../utils/jwtDecoded";

const ORDERS_PER_PAGE = 3;

const avatarPlaceholder = (label = "П") =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="60" fill="#e8f0e5"/>
      <text x="50%" y="50%" font-family="sans-serif" font-size="40" fill="#2f4f4f"
        text-anchor="middle" dominant-baseline="middle">${label}</text>
    </svg>`,
  )}`;

const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const getFormData = (user) => ({
  name: user?.name ?? "",
  email: user?.email ?? "",
  phone: user?.phone ?? "",
});

const AccountPage = ({ onBack, ...headerProps }) => {
  const [payload, setPayload] = useState(() => jwtDecoded() || {});
  const [orders, setOrders] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(() => getFormData(payload));
  const [page, setPage] = useState(1);

  const userId = payload?.id_user ?? payload?.id;
  const totalPages = Math.max(
    1,
    Math.ceil((orders?.length ?? 0) / ORDERS_PER_PAGE),
  );

  const visibleOrders = useMemo(() => {
    if (!orders) return [];
    const start = (page - 1) * ORDERS_PER_PAGE;
    return orders.slice(start, start + ORDERS_PER_PAGE);
  }, [orders, page]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchOrders = async () => {
      if (userId == null) {
        setOrders([]);
        setOrdersLoading(false);
        return;
      }

      try {
        setOrdersLoading(true);
        const response = await fetch(`/api/show_all_purchases_user/${userId}`, {
          signal: controller.signal,
        });
        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(data.message || "Не удалось загрузить заказы");
        }

        const userOrders = Array.isArray(data.userDataOnBD)
          ? data.userDataOnBD
          : [];

        setOrders(
          userOrders.map((order) => ({
            id: order.id_purchases,
            date: order.createdAt
              ? new Date(order.createdAt).toLocaleDateString("ru-RU")
              : "Дата неизвестна",
            status: order.status,
            total: order.total_sum,
            items: Array.isArray(order.plants_data)
              ? order.plants_data.map((plant) => plant.name)
              : [],
          })),
        );
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Ошибка чтения заказов:", error);
          setOrders([]);
        }
      } finally {
        if (!controller.signal.aborted) setOrdersLoading(false);
      }
    };

    fetchOrders();
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const startEditing = () => {
    setFormData(getFormData(payload));
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setFormData(getFormData(payload));
    setIsEditing(false);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const saveEditing = async () => {
    try {
      const requestData = {
        ...formData,
        id_user: userId,
      };

      const response = await fetch("/api/update_user_data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      });
      const data = await readResponse(response);

      if (!data.isValidation) {
        return console.log(data);
      }

      localStorage.setItem("JWTtoken", data.token);
      setPayload((previous) => ({ ...previous, ...formData }));
      setIsEditing(false);
    } catch (error) {
      console.error("Ошибка обновления данных пользователя:", error);
      window.alert(error.message || "Не удалось сохранить изменения");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("JWTtoken");
  };

  const avatarLabel = (payload?.name || "П").trim().charAt(0) || "П";

  return (
    <div className="page">
      <Header {...headerProps} />

      <main className="account">
        <div className="container">
          <button type="button" className="account__back" onClick={onBack}>
            ← Вернуться на главную
          </button>

          <div className="account__header">
            <img
              className="account__avatar"
              src={avatarPlaceholder(avatarLabel)}
              alt={payload?.name || "Аватар пользователя"}
            />
            <div>
              <h1 className="account__name">{payload?.name}</h1>
              <p className="account__meta">{payload?.email}</p>
            </div>
            <button
              type="button"
              className="btn btn--ghost account__logout"
              onClick={handleLogout}
            >
              Выйти
            </button>
          </div>

          <div className="account__grid">
            <section className="account-card">
              <h2 className="account-card__title">Личные данные</h2>

              {isEditing ? (
                <>
                  <label className="account-card__row">
                    <span>Имя:</span>
                    <input
                      type="text"
                      name="name"
                      className="account-card__input"
                      value={formData.name}
                      onChange={handleChange}
                    />
                  </label>

                  <label className="account-card__row">
                    <span>Email:</span>
                    <input
                      type="email"
                      name="email"
                      className="account-card__input"
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </label>

                  <label className="account-card__row">
                    <span>Телефон:</span>
                    <input
                      type="tel"
                      name="phone"
                      className="account-card__input"
                      value={formData.phone}
                      onChange={handleChange}
                    />
                  </label>

                  <div className="account-card__actions">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={cancelEditing}
                    >
                      Отменить
                    </button>
                    <button
                      type="button"
                      className="btn btn--dark"
                      onClick={saveEditing}
                    >
                      Сохранить
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="account-card__row">
                    <span>Имя</span>
                    <strong>{payload?.name}</strong>
                  </div>
                  <div className="account-card__row">
                    <span>Email</span>
                    <strong>{payload?.email}</strong>
                  </div>
                  <div className="account-card__row_t">
                    <span>Телефон</span>
                    <strong>{payload?.phone}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn--dark account-card__btn"
                    onClick={startEditing}
                  >
                    Редактировать
                  </button>
                </>
              )}
            </section>

            <section className="account-card account__purchases">
              <h2 className="account-card__title">Заказы</h2>

              {ordersLoading ? (
                <p className="account__empty">Загрузка заказов...</p>
              ) : !orders?.length ? (
                <p className="account__empty">Заказов пока нет.</p>
              ) : (
                <>
                  {visibleOrders.map((order) => (
                    <article className="order" key={order.id}>
                      <div className="order__head">
                        <div>
                          <h3 className="order__id">Заказ {order.id}</h3>
                          <span className="order__date">{order.date}</span>
                        </div>
                        <span
                          className={`order__status ${
                            order.status === "Доставлен"
                              ? "is-done"
                              : "is-progress"
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="order__items">{order.items.join(", ")}</p>
                      <div className="order__foot">
                        <span>Сумма: {order.total}р</span>
                      </div>
                    </article>
                  ))}

                  {orders.length > ORDERS_PER_PAGE && (
                    <div className="pagination">
                      <button
                        type="button"
                        className="pagination__btn"
                        onClick={() =>
                          setPage((current) => Math.max(1, current - 1))
                        }
                        disabled={page === 1}
                      >
                        ← Назад
                      </button>
                      <span className="pagination__info">
                        Страница {page} из {totalPages}
                      </span>
                      <button
                        type="button"
                        className="pagination__btn"
                        onClick={() =>
                          setPage((current) =>
                            Math.min(totalPages, current + 1),
                          )
                        }
                        disabled={page === totalPages}
                      >
                        Вперёд →
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AccountPage;
