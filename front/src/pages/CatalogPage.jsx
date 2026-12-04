import { useEffect, useMemo, useRef, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ProductModal from "../components/ProductModal";
import { useCart } from "../context/CartContext";
import "../assets/styles/Catalog.css";

const cartAddIcon = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
  </svg>`,
)}`;

const PRODUCTS_PER_PAGE = 12;

const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pageSet = new Set([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);
  const sortedPages = [...pageSet]
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= totalPages)
    .sort((a, b) => a - b);

  return sortedPages.reduce((result, pageNumber, index) => {
    const previousPage = sortedPages[index - 1];
    if (previousPage && pageNumber - previousPage > 1) result.push("…");
    result.push(pageNumber);
    return result;
  }, []);
};

const CatalogPage = ({ onBack, ...headerProps }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeCategory, setActiveCategory] = useState("Все");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [page, setPage] = useState(1);

  const { addToCart } = useCart();
  const gridRef = useRef(null);

  const categories = useMemo(
    () => [
      "Все",
      ...new Set(products.map((product) => product.category).filter(Boolean)),
    ],
    [products],
  );

  const filteredProducts = useMemo(
    () =>
      activeCategory === "Все"
        ? products
        : products.filter((product) => product.category === activeCategory),
    [products, activeCategory],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE),
  );
  const visibleProducts = useMemo(() => {
    const start = (page - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, page]);

  useEffect(() => {
    setPage(1);
  }, [activeCategory]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const controller = new AbortController();

    const loadProducts = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch("/api/show_plants", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Не удалось загрузить каталог (HTTP ${response.status})`,
          );
        }

        const data = await response.json();
        setProducts(
          Array.isArray(data.plantsSendToFront) ? data.plantsSendToFront : [],
        );
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Не удалось загрузить каталог");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadProducts();
    return () => controller.abort();
  }, []);

  const handleAddToCart = (product) => {
    addToCart(product);
    setSelectedProduct(null);
  };

  const goToPage = (nextPage) => {
    const next = Math.min(Math.max(1, nextPage), totalPages);
    if (next === page) return;

    setPage(next);
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (loading) return <p>Загрузка каталога...</p>;
  if (error) return <p role="alert">Ошибка: {error}</p>;

  return (
    <div className="page">
      <Header {...headerProps} />

      <main className="catalog">
        <div className="container">
          <button type="button" className="catalog__back" onClick={onBack}>
            ← Вернуться на главную
          </button>

          <h1 className="catalog__title">Каталог растений</h1>
          <p className="catalog__subtitle">
            Нажмите на карточку, чтобы посмотреть описание и уход.
          </p>

          <div className="catalog__filters">
            {categories.map((category) => (
              <button
                type="button"
                key={category}
                className={`catalog__filter ${activeCategory === category ? "is-active" : ""}`}
                aria-pressed={activeCategory === category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="catalog__grid" ref={gridRef}>
            {visibleProducts.map((product) => (
              <article
                className="catalog-card"
                key={product.id}
                id={`product-${product.id}`}
                onClick={() => setSelectedProduct(product)}
                tabIndex={0}
                role="button"
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedProduct(product);
                  }
                }}
              >
                <div className="catalog-card__img">
                  <img
                    src={product.img || "/img/placeholder.jpg"}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                  />
                </div>

                <div className="catalog-card__info">
                  <div>
                    <h3 className="catalog-card__name">{product.name}</h3>
                    <span className="catalog-card__category">
                      {product.category}
                    </span>
                    <span className="catalog-card__price">
                      {product.price}р
                    </span>
                  </div>

                  <button
                    type="button"
                    className="catalog-card__add"
                    aria-label={`Добавить ${product.name} в корзину`}
                    onClick={(event) => {
                      event.stopPropagation();
                      addToCart(product);
                    }}
                  >
                    <img src={cartAddIcon} alt="" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {filteredProducts.length === 0 && (
            <p className="catalog__empty">В этой категории пока нет товаров.</p>
          )}

          {totalPages > 1 && (
            <nav
              className="catalog__pagination"
              aria-label="Пагинация каталога"
            >
              <button
                type="button"
                className="catalog__page-btn"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
                aria-label="Предыдущая страница"
              >
                ← Назад
              </button>

              {getPageNumbers(page, totalPages).map((pageNumber, index) =>
                pageNumber === "…" ? (
                  <span
                    className="catalog__page-ellipsis"
                    key={`ellipsis-${index}`}
                  >
                    …
                  </span>
                ) : (
                  <button
                    type="button"
                    key={pageNumber}
                    className={`catalog__page-btn ${pageNumber === page ? "is-active" : ""}`}
                    onClick={() => goToPage(pageNumber)}
                    aria-current={pageNumber === page ? "page" : undefined}
                  >
                    {pageNumber}
                  </button>
                ),
              )}

              <button
                type="button"
                className="catalog__page-btn"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
                aria-label="Следующая страница"
              >
                Вперёд →
              </button>
            </nav>
          )}
        </div>
      </main>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <Footer />
    </div>
  );
};

export default CatalogPage;
