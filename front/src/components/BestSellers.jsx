import { useState, useEffect } from "react";
import "../assets/styles/BestSellers.css";
import { useCart } from "../context/CartContext";
import ProductModal from "../components/ProductModal";
import { jwtDecoded } from "../utils/jwtDecoded";
import snakePlant from "../assets/img/product-snake.jpg";
import peaceLily from "../assets/img/product-peace-lily.jpg";
import monstera from "../assets/img/product-monstera.jpg";
import zzPlant from "../assets/img/product-zz.jpg";

const cartAddIcon = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
  </svg>`,
)}`;

const BestSellers = () => {
  const { addToCart } = useCart();
  const [payloadUserData] = useState(() => jwtDecoded());
  const [selected, setSelected] = useState(null);
  const [bestseller, setBestseller] = useState([]);

  useEffect(() => {
    const fetchRequest = async () => {
      const respone = await fetch("/api/most_popular_plants");
      const data = await respone.json();

      console.log(data);
      setBestseller(data.bestsellers);
    };
    fetchRequest();
  }, []);

  const handleAdd = (product) => {
    addToCart(product, payloadUserData.id);
    setSelected(null);
  };

  return (
    <section className="best" id="blog">
      <div className="container">
        <h2 className="section-title">Наши бестселлеры</h2>
        <div className="best__grid">
          {bestseller.map((p) => (
            <article
              className="product"
              id={p.id}
              key={p.id}
              onClick={() => setSelected(p)}
              style={{ cursor: "pointer" }}
            >
              <div className="product__img">
                <img src={p.url_link} alt={p.name} />
              </div>
              <div className="product__info">
                <div>
                  <h3 className="product__name">{p.name}</h3>
                  <span className="product__price">{p.price}р</span>
                </div>
                <button
                  className="product__add"
                  aria-label="Добавить в корзину"
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart(p, payloadUserData?.id); // ← ?.id
                  }}
                >
                  <img src={cartAddIcon} alt="" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <ProductModal
        product={selected}
        onClose={() => setSelected(null)}
        onAddToCart={handleAdd}
      />
    </section>
  );
};

export default BestSellers;
