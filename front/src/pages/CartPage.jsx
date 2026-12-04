import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { jwtDecoded } from "../utils/jwtDecoded";
import { useCart } from "../context/CartContext";
import "../assets/styles/Cart.css";

const readResponse = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const CartPage = ({ onBack, onShopNow, onRequireAuth, ...headerProps }) => {
  const {
    items,
    changeQty: changeCartQty,
    removeFromCart: removeCartItem,
    replaceCart,
    clearCart,
    totalPrice,
  } = useCart();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ordering, setOrdering] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);

  const token = localStorage.getItem("JWTtoken");
  const user = jwtDecoded();
  const userId = user?.id_user ?? user?.id ?? null;
  const isAuthenticated = Boolean(token && userId != null);

  useEffect(() => {
    const controller = new AbortController();

    const loadBasket = async () => {
      if (!isAuthenticated) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const response = await fetch("/api/show_user_basket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_user: userId }),
          signal: controller.signal,
        });
        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(data.message || "Не удалось загрузить корзину");
        }

        if (
          data.message === "Ваша корзина пуста" ||
          !Array.isArray(data.data)
        ) {
          replaceCart([]);
          return;
        }

        const formattedItems = data.data.map((item) => ({
          id: item.id_plant,
          qty: Number(item.count_plant) || 1,
          name: item["plant.name"] || "Неизвестное растение",
          price: Number(item["plant.price"]) || 0,
          img: item["plant.url_link"] || "/img/placeholder.jpg",
        }));

        replaceCart(formattedItems);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Ошибка при загрузке корзины");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadBasket();
    return () => controller.abort();
  }, [userId, isAuthenticated, replaceCart]);

  const changeQty = async (plantId, delta) => {
    const currentItem = items.find(
      (item) => String(item.id) === String(plantId),
    );
    if (!currentItem || currentItem.qty + delta < 1) return;

    if (!isAuthenticated) {
      changeCartQty(plantId, delta);
      return;
    }

    try {
      setError(null);
      const response = await fetch("/api/update_user_basket", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_user: userId, id_plant: plantId, delta }),
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Не удалось изменить количество");
      }

      changeCartQty(plantId, delta);
    } catch (updateError) {
      setError(updateError.message || "Ошибка изменения количества");
    }
  };

  const removeFromCart = async (plantId) => {
    if (!isAuthenticated) {
      removeCartItem(plantId);
      return;
    }

    try {
      setError(null);
      const response = await fetch("/api/remove_plant_in_basket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_user: userId, id_plant: plantId }),
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Не удалось удалить товар");
      }

      removeCartItem(plantId);
    } catch (removeError) {
      setError(removeError.message || "Ошибка удаления товара");
    }
  };

  const removeAllBasket = async () => {
    if (isAuthenticated) {
      try {
        setError(null);
        const response = await fetch("/api/remove_all_basket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_user: userId }),
        });
        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(data.message || "Не удалось очистить корзину");
        }
      } catch (clearError) {
        setError(clearError.message || "Ошибка очистки корзины");
        return;
      }
    }

    clearCart();
  };

  const addPurchases = async () => {
    if (ordering || items.length === 0) return;

    setOrdering(true);
    setError(null);

    try {
      const response = await fetch("/api/add_purchases_user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_user: userId, items }),
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Не удалось оформить заказ");
      }

      // Текущий сервер очищает таблицу basket внутри add_purchases_user.
      clearCart();
      setOrderSuccess(true);
    } catch (orderError) {
      setError(orderError.message || "Ошибка оформления заказа");
    } finally {
      setOrdering(false);
    }
  };

  const handleCheckout = () => {
    if (items.length === 0 || ordering) return;

    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }

    addPurchases();
  };

  if (loading) {
    return (
      <div className="page">
        <Header {...headerProps} />
        <main className="cart">
          <div className="container">
            <h2>Загрузка корзины...</h2>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="page">
      <Header {...headerProps} />

      <main className="cart">
        <div className="container">
          <button type="button" className="cart__back" onClick={onBack}>
            ← Вернуться на главную
          </button>

          <h1 className="cart__title">Корзина</h1>

          {orderSuccess ? (
            <div className="cart__success">
              <div className="cart__success-icon">✓</div>
              <h2 className="cart__success-title">Заказ успешно оформлен!</h2>
              <p className="cart__success-text">
                Спасибо за покупку. Мы свяжемся с вами в ближайшее время.
              </p>
              <button
                type="button"
                className="btn btn--dark"
                onClick={onShopNow}
              >
                Продолжить покупки
              </button>
            </div>
          ) : (
            <>
              {error && (
                <p role="alert" style={{ color: "red", marginBottom: "20px" }}>
                  Ошибка: {error}
                </p>
              )}

              {items.length === 0 ? (
                <div className="cart__empty">
                  <p>Ваша корзина пуста.</p>
                  <button
                    type="button"
                    className="btn btn--dark"
                    onClick={onShopNow}
                  >
                    Перейти в каталог
                  </button>
                </div>
              ) : (
                <div className="cart__layout">
                  <div className="cart__list">
                    {items.map((item) => (
                      <article className="cart-item" key={item.id}>
                        <div className="cart-item__img">
                          <img
                            src={item.img}
                            alt={item.name}
                            loading="lazy"
                            decoding="async"
                          />
                        </div>

                        <div className="cart-item__info">
                          <h3 className="cart-item__name">{item.name}</h3>
                          <span className="cart-item__price">
                            {Number(item.price || 0).toFixed(2)}р
                          </span>
                        </div>

                        <div className="cart-item__qty">
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, -1)}
                            aria-label={`Уменьшить количество ${item.name}`}
                          >
                            −
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => changeQty(item.id, 1)}
                            aria-label={`Увеличить количество ${item.name}`}
                          >
                            +
                          </button>
                        </div>

                        <div className="cart-item__subtotal">
                          {(Number(item.price || 0) * item.qty).toFixed(2)}р
                        </div>

                        <button
                          type="button"
                          className="cart-item__remove"
                          onClick={() => removeFromCart(item.id)}
                          aria-label={`Удалить ${item.name} из корзины`}
                        >
                          ✕
                        </button>
                      </article>
                    ))}

                    <button
                      type="button"
                      className="cart__clear"
                      onClick={removeAllBasket}
                    >
                      Очистить корзину
                    </button>
                  </div>

                  <aside className="cart__summary">
                    <h2 className="cart__summary-title">Итого</h2>
                    <div className="cart__summary-row">
                      <span>Товары</span>
                      <span>
                        {items.reduce((sum, item) => sum + item.qty, 0)} шт.
                      </span>
                    </div>
                    <div className="cart__summary-row">
                      <span>Доставка</span>
                      <span>Бесплатно</span>
                    </div>
                    <div className="cart__summary-row cart__summary-row--total">
                      <span>Сумма</span>
                      <span>{totalPrice.toFixed(2)}р</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--dark cart__checkout"
                      onClick={handleCheckout}
                      disabled={ordering}
                    >
                      {ordering ? "Оформляем..." : "Оформить заказ"}
                    </button>
                  </aside>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default CartPage;
