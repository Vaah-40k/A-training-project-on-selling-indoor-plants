import "../assets/styles/ProductModal.css";

const ProductModal = ({ product, onClose, onAddToCart }) => {
  if (!product) return null;

  const care = product.care ?? {};

  const careItems = [
    ["Свет:", care.light],
    ["Полив:", care.water],
    ["Влажность:", care.humidity],
    ["Температура:", care.temp],
  ];

  return (
    <div className="modal" onClick={onClose}>
      <div
        className="modal__content"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
      >
        <button
          type="button"
          className="modal__close"
          onClick={onClose}
          aria-label="Закрыть"
        >
          ✕
        </button>

        <div className="modal__body">
          <div className="modal__img">
            <img src={product.img || product.url_link} alt={product.name} />
          </div>

          <div className="modal__info">
            <span className="modal__category">{product.category}</span>
            <h2 className="modal__title">{product.name}</h2>
            <span className="modal__price">{product.price}р</span>
            <p className="modal__desc">{product.description}</p>

            <div className="modal__care">
              <h3 className="modal__care-title">Уход</h3>
              <ul className="modal__care-list">
                {careItems.map(([label, value]) => (
                  <li key={label}>
                    <strong>{label}</strong> {value || "—"}
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              className="btn btn--dark modal__add"
              onClick={() => onAddToCart(product)}
            >
              Добавить в корзину
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductModal;
