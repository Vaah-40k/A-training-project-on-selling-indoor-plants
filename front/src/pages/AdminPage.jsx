import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../assets/styles/Admin.css";

const ITEMS_PER_PAGE = 10;

const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const avatarPlaceholder = (label) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="60" fill="#1e3a2b"/>
      <text x="50%" y="50%" font-family="sans-serif" font-size="40" fill="#e8f0e5"
        text-anchor="middle" dominant-baseline="middle">${label}</text>
    </svg>`,
  )}`;

const productPlaceholder = (label) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
      <rect width="100%" height="100%" fill="#e8f0e5"/>
      <text x="50%" y="50%" font-family="sans-serif" font-size="12" fill="#2f4f4f"
        text-anchor="middle" dominant-baseline="middle">${label}</text>
    </svg>`,
  )}`;

const ADMIN = {
  name: "Эльдар",
  email: "eldarsibrimov18@gmail.com",
  role: "Администратор",
  joined: "01 января 2026",
  avatar: avatarPlaceholder("Э"),
};

const EMPTY_PRODUCT_FORM = {
  type: "",
  name: "",
  description: "",
  price: "",
  light: "",
  watering: "",
  humidity: "",
  temperature: "",
};

const statusClass = (status) => {
  if (status === "Доставлен" || status === "Активен") return "is-done";
  if (["В пути", "Обрабатывается", "Мало на складе"].includes(status)) {
    return "is-progress";
  }
  return "is-danger";
};

const formatPurchase = (order, usersById) => ({
  date: order.createdAt
    ? new Date(order.createdAt).toLocaleString("ru-RU")
    : "Дата неизвестна",
  id_purchases: order.id_purchases,
  status: order.status,
  total: order.total_sum,
  id_user: order.id_user,
  user: usersById.get(String(order.id_user))?.name || "Неизвестный",
});

const AdminPage = ({ onBack, ...headerProps }) => {
  const [tab, setTab] = useState("dashboard");
  const [ordersPage, setOrdersPage] = useState(1);
  const [productsPage, setProductsPage] = useState(1);
  const [usersPage, setUsersPage] = useState(1);

  const [dataAllPurchases, setDataAllPurchases] = useState([]);
  const [dataAllUsers, setDataAllUsers] = useState([]);
  const [mockStats, setMockStats] = useState([]);
  const [products, setProducts] = useState([]);
  const [pageError, setPageError] = useState("");

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [productError, setProductError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalOrdersPages = Math.max(
    1,
    Math.ceil(dataAllPurchases.length / ITEMS_PER_PAGE),
  );
  const totalProductsPages = Math.max(
    1,
    Math.ceil(products.length / ITEMS_PER_PAGE),
  );
  const totalUsersPages = Math.max(
    1,
    Math.ceil(dataAllUsers.length / ITEMS_PER_PAGE),
  );

  const visibleOrders = useMemo(() => {
    const start = (ordersPage - 1) * ITEMS_PER_PAGE;
    return dataAllPurchases.slice(start, start + ITEMS_PER_PAGE);
  }, [dataAllPurchases, ordersPage]);

  const visibleProducts = useMemo(() => {
    const start = (productsPage - 1) * ITEMS_PER_PAGE;
    return products.slice(start, start + ITEMS_PER_PAGE);
  }, [products, productsPage]);

  const visibleUsers = useMemo(() => {
    const start = (usersPage - 1) * ITEMS_PER_PAGE;
    return dataAllUsers.slice(start, start + ITEMS_PER_PAGE);
  }, [dataAllUsers, usersPage]);

  const fetchProducts = useCallback(async () => {
    const response = await fetch("/api/show_plants");
    const data = await readResponse(response);

    if (!response.ok) {
      throw new Error(data.message || "Не удалось получить товары");
    }

    setProducts(
      Array.isArray(data.plantsSendToFront) ? data.plantsSendToFront : [],
    );
  }, []);

  useEffect(() => {
    if (ordersPage > totalOrdersPages) setOrdersPage(totalOrdersPages);
  }, [ordersPage, totalOrdersPages]);

  useEffect(() => {
    if (productsPage > totalProductsPages) setProductsPage(totalProductsPages);
  }, [productsPage, totalProductsPages]);

  useEffect(() => {
    if (usersPage > totalUsersPages) setUsersPage(totalUsersPages);
  }, [usersPage, totalUsersPages]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchAdminData = async () => {
      try {
        setPageError("");
        const options = { signal: controller.signal };
        const [
          usersResponse,
          purchasesResponse,
          statsResponse,
          plantsResponse,
        ] = await Promise.all([
          fetch("/api/show_all_users", options),
          fetch("/api/show_all_purchases_user/-1", options),
          fetch("/api/get_static_data_admin", options),
          fetch("/api/show_plants", options),
        ]);

        const [usersData, purchasesData, statsData, plantsData] =
          await Promise.all([
            readResponse(usersResponse),
            readResponse(purchasesResponse),
            readResponse(statsResponse),
            readResponse(plantsResponse),
          ]);

        const failedResponse = [
          [usersResponse, usersData],
          [purchasesResponse, purchasesData],
          [statsResponse, statsData],
          [plantsResponse, plantsData],
        ].find(([response]) => !response.ok);

        if (failedResponse) {
          throw new Error(
            failedResponse[1].message || "Не удалось загрузить данные админки",
          );
        }

        const users = Array.isArray(usersData.allUserData)
          ? usersData.allUserData
          : [];
        const purchases = Array.isArray(purchasesData.userDataOnBD)
          ? purchasesData.userDataOnBD
          : [];
        const usersById = new Map(
          users.map((user) => [String(user.id_user), user]),
        );
        const orderCounts = new Map();

        purchases.forEach((order) => {
          const userKey = String(order.id_user);
          orderCounts.set(userKey, (orderCounts.get(userKey) || 0) + 1);
        });
        console.log(users);
        setDataAllUsers(
          users.map((user) => ({
            email: user.email,
            id_user: user.id_user,
            joined: user.createdAt,
            name: user.name,
            orders: orderCounts.get(String(user.id_user)) || 0,
            role: "Покупатель",
          })),
        );

        setDataAllPurchases(
          purchases.map((order) => formatPurchase(order, usersById)),
        );
        setMockStats(
          Array.isArray(statsData.mockStats) ? statsData.mockStats : [],
        );
        setProducts(
          Array.isArray(plantsData.plantsSendToFront)
            ? plantsData.plantsSendToFront
            : [],
        );
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Ошибка загрузки данных администратора:", error);
          setPageError(error.message || "Не удалось загрузить данные");
        }
      }
    };

    fetchAdminData();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!imagePreview) return undefined;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const openProductModal = () => {
    setProductForm(EMPTY_PRODUCT_FORM);
    setSelectedImage(null);
    setImagePreview("");
    setProductError("");
    setIsProductModalOpen(true);
  };

  const closeProductModal = () => {
    if (isSubmitting) return;
    setIsProductModalOpen(false);
    setProductForm(EMPTY_PRODUCT_FORM);
    setSelectedImage(null);
    setImagePreview("");
    setProductError("");
  };

  const handleProductChange = (event) => {
    const { name, value } = event.target;
    setProductForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProductError("Выберите файл изображения");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProductError("Размер изображения не должен превышать 5 МБ");
      event.target.value = "";
      return;
    }

    setProductError("");
    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleAddProduct = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!selectedImage) {
      setProductError("Необходимо выбрать изображение товара");
      return;
    }

    setIsSubmitting(true);
    setProductError("");

    try {
      const formData = new FormData();
      Object.entries(productForm).forEach(([key, value]) =>
        formData.append(key, value),
      );
      formData.append("image", selectedImage);

      const response = await fetch("/api/add_plant", {
        method: "POST",
        body: formData,
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Не удалось добавить товар");
      }

      await fetchProducts();
      setProductsPage(1);
      setIsProductModalOpen(false);
      setProductForm(EMPTY_PRODUCT_FORM);
      setSelectedImage(null);
      setImagePreview("");
      window.alert("Товар успешно добавлен!");
    } catch (error) {
      console.error("Ошибка добавления товара:", error);
      setProductError(error.message || "Ошибка добавления товара");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async (productId, productName) => {
    if (
      !window.confirm(`Вы действительно хотите удалить товар "${productName}"?`)
    ) {
      return;
    }

    try {
      const response = await fetch(`/api/remove_plant/${productId}`, {
        method: "DELETE",
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Не удалось удалить товар");
      }

      setProducts((current) =>
        current.filter((product) => String(product.id) !== String(productId)),
      );
    } catch (error) {
      console.error("Ошибка удаления товара:", error);
      window.alert(error.message || "Ошибка удаления товара");
    }
  };

  const tabs = [
    ["dashboard", "Обзор"],
    ["products", "Товары"],
    ["orders", "Заказы"],
    ["users", "Пользователи"],
  ];

  return (
    <div className="page">
      <Header {...headerProps} />

      <main className="admin">
        <div className="container">
          <button type="button" className="admin__back" onClick={onBack}>
            ← Вернуться на главную
          </button>

          <div className="admin__header">
            <img
              className="admin__avatar"
              src={ADMIN.avatar}
              alt={ADMIN.name}
            />
            <div>
              <h1 className="admin__name">{ADMIN.name}</h1>
              <p className="admin__meta">
                {ADMIN.email} · {ADMIN.role} · с {ADMIN.joined}
              </p>
            </div>
            <button type="button" className="btn btn--ghost admin__logout">
              Выйти
            </button>
          </div>

          <div className="admin__tabs">
            {tabs.map(([id, label]) => (
              <button
                type="button"
                key={id}
                id={id}
                className={`admin__tab ${tab === id ? "is-active" : ""}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {pageError && <p role="alert">{pageError}</p>}

          {tab === "dashboard" && (
            <>
              <div className="admin__stats">
                {mockStats.map((stat, index) => (
                  <div className="admin-stat" key={`${stat.label}-${index}`}>
                    <span className="admin-stat__label">{stat.label}</span>
                    <strong className="admin-stat__value">{stat.value}</strong>
                    <span className="admin-stat__trend">
                      +{stat.trend} за неделю
                    </span>
                  </div>
                ))}
              </div>

              <div className="admin__grid-2">
                <section className="admin-card">
                  <h2 className="admin-card__title">Последние заказы</h2>
                  <div className="admin-table">
                    {dataAllPurchases
                      .toReversed()
                      .slice(0, 4)
                      .map((order) => (
                        <div
                          className="admin-table__row"
                          key={order.id_purchases}
                        >
                          <span className="admin-table__strong">
                            {order.id_purchases}
                          </span>
                          <span>{order.user}</span>
                          <span>{order.total}</span>
                          <span
                            className={`admin-badge ${statusClass(order.status)}`}
                          >
                            {order.status}
                          </span>
                        </div>
                      ))}
                  </div>
                </section>

                <section className="admin-card">
                  <h2 className="admin-card__title">Новые пользователи</h2>
                  <div className="admin-table">
                    {dataAllUsers
                      .toReversed()
                      .slice(0, 4)
                      .map((user) => (
                        <div className="admin-table__row" key={user.id_user}>
                          <span className="admin-table__strong">
                            {user.name}
                          </span>
                          <span>{user.email}</span>
                          <span>{user.role}</span>
                        </div>
                      ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {tab === "products" && (
            <section className="admin-card">
              <div className="admin-card__head">
                <h2 className="admin-card__title">Товары</h2>
                <button
                  type="button"
                  className="btn btn--dark"
                  onClick={openProductModal}
                >
                  + Добавить товар
                </button>
              </div>

              <div className="admin-table admin-table--products">
                {products.length ? (
                  visibleProducts.map((product) => (
                    <div
                      className="admin-table__row admin-products-row"
                      key={product.id}
                    >
                      <img
                        className="admin-table__thumb"
                        src={
                          product.url_link ||
                          productPlaceholder(product.name?.slice(0, 3) || "IMG")
                        }
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="admin-table__strong">
                        {product.name}
                      </span>
                      <span>{product.category}</span>
                      <span>{Number(product.price).toFixed(2)}р</span>
                      <span className={`admin-badge ${statusClass("Активен")}`}>
                        Активен
                      </span>
                      <button
                        type="button"
                        className="admin-product-delete"
                        title="Удалить товар"
                        aria-label={`Удалить ${product.name}`}
                        onClick={() =>
                          handleDeleteProduct(product.id, product.name)
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="admin-products-empty">Товары отсутствуют</p>
                )}
              </div>

              {products.length > ITEMS_PER_PAGE && (
                <div className="admin-pagination">
                  <button
                    type="button"
                    className="admin-pagination__btn"
                    onClick={() =>
                      setProductsPage((current) => Math.max(1, current - 1))
                    }
                    disabled={productsPage === 1}
                  >
                    ← Назад
                  </button>
                  <span className="admin-pagination__info">
                    Страница {productsPage} из {totalProductsPages}
                  </span>
                  <button
                    type="button"
                    className="admin-pagination__btn"
                    onClick={() =>
                      setProductsPage((current) =>
                        Math.min(totalProductsPages, current + 1),
                      )
                    }
                    disabled={productsPage === totalProductsPages}
                  >
                    Вперёд →
                  </button>
                </div>
              )}
            </section>
          )}

          {tab === "orders" && (
            <section className="admin-card">
              <h2 className="admin-card__title">Заказы</h2>
              <div className="admin-table admin-table--orders">
                {visibleOrders.map((order) => (
                  <div className="admin-table__row" key={order.id_purchases}>
                    <span className="admin-table__strong">
                      Id заказа: {order.id_purchases}
                    </span>
                    <span>{order.user}</span>
                    <span>{order.date}</span>
                    <span>{order.total}</span>
                    <span
                      className={`admin-badge ${statusClass(order.status)}`}
                    >
                      {order.status}
                    </span>
                  </div>
                ))}
              </div>

              {dataAllPurchases.length > ITEMS_PER_PAGE && (
                <div className="admin-orders-pagination">
                  <button
                    type="button"
                    className="admin-orders-pagination__btn"
                    onClick={() =>
                      setOrdersPage((current) => Math.max(1, current - 1))
                    }
                    disabled={ordersPage === 1}
                  >
                    ← Назад
                  </button>
                  <span className="admin-orders-pagination__info">
                    Страница {ordersPage} из {totalOrdersPages}
                  </span>
                  <button
                    type="button"
                    className="admin-orders-pagination__btn"
                    onClick={() =>
                      setOrdersPage((current) =>
                        Math.min(totalOrdersPages, current + 1),
                      )
                    }
                    disabled={ordersPage === totalOrdersPages}
                  >
                    Вперёд →
                  </button>
                </div>
              )}
            </section>
          )}

          {tab === "users" && (
            <section className="admin-card">
              <h2 className="admin-card__title">Пользователи</h2>
              <div className="admin-table admin-table--users">
                {visibleUsers.map((user) => (
                  <div className="admin-table__row" key={user.id_user}>
                    <span className="admin-table__strong">{user.name}</span>
                    <span>{user.email}</span>
                    <span>{user.role}</span>
                    <span>{user.orders} заказов</span>
                    <span>{user.joined}</span>
                  </div>
                ))}
              </div>

              {dataAllUsers.length > ITEMS_PER_PAGE && (
                <div className="admin-pagination">
                  <button
                    type="button"
                    className="admin-pagination__btn"
                    onClick={() =>
                      setUsersPage((current) => Math.max(1, current - 1))
                    }
                    disabled={usersPage === 1}
                  >
                    ← Назад
                  </button>
                  <span className="admin-pagination__info">
                    Страница {usersPage} из {totalUsersPages}
                  </span>
                  <button
                    type="button"
                    className="admin-pagination__btn"
                    onClick={() =>
                      setUsersPage((current) =>
                        Math.min(totalUsersPages, current + 1),
                      )
                    }
                    disabled={usersPage === totalUsersPages}
                  >
                    Вперёд →
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {isProductModalOpen && (
        <div
          className="admin-product-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProductModal();
          }}
        >
          <div className="admin-product-modal">
            <div className="admin-product-modal__head">
              <h2>Добавление товара</h2>
              <button
                type="button"
                className="admin-product-modal__close"
                onClick={closeProductModal}
                disabled={isSubmitting}
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <form className="admin-product-form" onSubmit={handleAddProduct}>
              <label className="admin-product-field">
                <span>Название товара</span>
                <input
                  type="text"
                  name="name"
                  maxLength="50"
                  value={productForm.name}
                  onChange={handleProductChange}
                  placeholder="Например, Монстера"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Категория</span>
                <input
                  type="text"
                  name="type"
                  maxLength="80"
                  value={productForm.type}
                  onChange={handleProductChange}
                  placeholder="Введите категорию товара"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Цена (р)</span>
                <input
                  type="number"
                  name="price"
                  min="0.01"
                  step="0.01"
                  value={productForm.price}
                  onChange={handleProductChange}
                  placeholder="25.99"
                  required
                />
              </label>

              <label className="admin-product-field admin-product-field--full">
                <span>Описание</span>
                <textarea
                  name="description"
                  value={productForm.description}
                  onChange={handleProductChange}
                  placeholder="Описание растения..."
                  rows="3"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Освещение</span>
                <input
                  type="text"
                  name="light"
                  maxLength="100"
                  value={productForm.light}
                  onChange={handleProductChange}
                  placeholder="Яркий рассеянный свет"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Полив</span>
                <input
                  type="text"
                  name="watering"
                  maxLength="100"
                  value={productForm.watering}
                  onChange={handleProductChange}
                  placeholder="1 раз в неделю"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Влажность</span>
                <input
                  type="text"
                  name="humidity"
                  maxLength="50"
                  value={productForm.humidity}
                  onChange={handleProductChange}
                  placeholder="Средняя"
                  required
                />
              </label>

              <label className="admin-product-field">
                <span>Температура</span>
                <input
                  type="text"
                  name="temperature"
                  maxLength="50"
                  value={productForm.temperature}
                  onChange={handleProductChange}
                  placeholder="+18...+25 °C"
                  required
                />
              </label>

              <div className="admin-product-field admin-product-field--full">
                <span>Изображение товара</span>
                <label className="admin-product-image">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    required
                  />
                  <span>
                    {selectedImage
                      ? selectedImage.name
                      : "Нажмите, чтобы выбрать изображение"}
                  </span>
                </label>
                {imagePreview && (
                  <img
                    className="admin-product-preview"
                    src={imagePreview}
                    alt="Предварительный просмотр"
                  />
                )}
                <small>JPG, PNG или WEBP. Максимум 5 МБ.</small>
              </div>

              {productError && (
                <p className="admin-product-error">{productError}</p>
              )}

              <div className="admin-product-form__actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={closeProductModal}
                  disabled={isSubmitting}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="btn btn--dark"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Сохранение..." : "Добавить товар"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default AdminPage;
