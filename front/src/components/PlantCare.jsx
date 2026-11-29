import "../assets/styles/PlantCare.css";
import bannerBg from "../assets/img/photo_2026-11-19_13-05-32.jpg";
import { svgDataUri } from "../utils/svgDataUri";

const iconWater = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1e3a2b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
  </svg>
`);

const iconCare = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1e3a2b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
  </svg>
`);

const careCards = [
  {
    icon: iconWater,
    title: "Руководство по поливу",
    text: "Узнайте, сколько воды на самом деле нужно вашим растениям.",
  },
  {
    icon: iconCare,
    title: "Советы по уходу",
    text: "Лучшие советы для счастливых и здоровых растений.",
  },
];

const PlantCare = () => (
  <section className="plant-care" id="care">
    <div className="container">
      <div
        className="plant-care__banner"
        style={{ backgroundImage: `url(${bannerBg})` }}
      >
        <div className="plant-care__content">
          <h2>
            Уход за растениями
            <br />— это просто
          </h2>
          <p>
            Советы и руководства, которые помогут вашим растениям расти лучше.
          </p>
          <button type="button" className="btn btn--light">
            Смотреть руководства
          </button>
        </div>

        <div className="plant-care__cards">
          {careCards.map(({ icon, title, text }) => (
            <div className="care-card" key={title}>
              <img src={icon} alt="" />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

export default PlantCare;
