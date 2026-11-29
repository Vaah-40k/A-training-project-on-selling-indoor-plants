import "../assets/styles/Categories.css";
import indoor from "../assets/img/5.jpg";
import outdoor from "../assets/img/4.jpg";
import succulents from "../assets/img/3.jpg";
import airpurifying from "../assets/img/2.jpg";
import care from "../assets/img/1.jpg";

const categories = [
  { img: indoor, name: "Комнатные растения" },
  { img: outdoor, name: "Садовые растения" },
  { img: succulents, name: "Суккуленты" },
  { img: airpurifying, name: "Очищающие воздух" },
  { img: care, name: "Уход за растениями" },
];

const Categories = () => (
  <section className="categories" id="shop">
    <div className="container">
      <h2 className="section-title">Наши категории</h2>

      <div className="categories__grid">
        {categories.map(({ img, name }) => (
          <a href="#shop" className="category" key={name}>
            <div className="category__img">
              <img src={img} alt={name} loading="lazy" decoding="async" />
            </div>
            <span className="category__name">{name}</span>
          </a>
        ))}
      </div>
    </div>
  </section>
);

export default Categories;
