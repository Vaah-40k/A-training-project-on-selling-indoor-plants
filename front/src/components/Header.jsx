import "../assets/styles/Header.css";
import { useCart } from "../context/CartContext";
import { jwtDecoded } from "../utils/jwtDecoded";
import { svgDataUri } from "../utils/svgDataUri";

const logo = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="15" fill="#1e3a2b"/>
    <path d="M16 24c-4-3-6-7-6-11 3 0 6 2 6 6 0-4 3-6 6-6 0 4-2 8-6 11z" fill="#e8f0e5"/>
  </svg>
`);

const cartIcon = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1e3a2b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
  </svg>
`);

const navigationLinks = [
  { href: "#home", label: "Главная", action: "home" },
  { href: "#shop", label: "Магазин", action: "shop" },
  { href: "#about", label: "О нас", section: "about" },
  {
    href: "#care",
    label: "Уход за растениями",
    section: "care",
  },
  { href: "#blog", label: "Блог", section: "blog" },
];

const Header = ({
  onLoginClick,
  onRegisterClick,
  onCartClick,
  onAccountClick,
  onAdminClick,
  onShopClick,
  onHomeClick,
}) => {
  const { totalCount } = useCart();
  const user = jwtDecoded() ?? {};
  console.log(user);
  const isAdmin = user.email === "eldarsibrimov18@gmail.com";
  // Сохраняем прежнее поведение: отсутствие флага трактуется как авторизация.
  const isAuthorized = user.haveJSTtoken ?? true;

  const handleHome = (event) => {
    event.preventDefault();
    onHomeClick?.();
  };

  const handleShop = (event) => {
    event.preventDefault();
    onShopClick?.();
  };

  const scrollToId = (id) => {
    const element = document.getElementById(id);

    if (!element) return false;

    element.scrollIntoView({ behavior: "smooth", block: "start" });
    return true;
  };

  const handleSection = (event, id) => {
    event.preventDefault();

    // Если секция уже отрисована, сразу прокручиваем страницу.
    if (scrollToId(id)) return;

    // Иначе сначала возвращаемся на главную, затем ждём её отрисовки.
    onHomeClick?.();

    let attempts = 0;
    const tryScroll = () => {
      if (scrollToId(id)) return;

      attempts += 1;
      if (attempts < 30) requestAnimationFrame(tryScroll);
    };

    requestAnimationFrame(tryScroll);
  };

  const handleNavigation = (event, link) => {
    if (link.action === "home") return handleHome(event);
    if (link.action === "shop") return handleShop(event);
    if (link.section) return handleSection(event, link.section);
  };

  return (
    <header className="header">
      <div className="container header__inner">
        <a href="#home" className="header__logo" onClick={handleHome}>
          <img src={logo} alt="" />
          <span>GreenNest</span>
        </a>

        <nav className="header__nav" aria-label="Основная навигация">
          {navigationLinks.map((link) => (
            <a
              href={link.href}
              key={link.href}
              onClick={(event) => handleNavigation(event, link)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="header__actions">
          {isAuthorized ? (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={onAccountClick}
              >
                Кабинет
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={onAdminClick}
                >
                  Админ
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={onLoginClick}
              >
                Вход
              </button>
              <button
                type="button"
                className="btn btn--dark"
                onClick={onRegisterClick}
              >
                Регистрация
              </button>
            </>
          )}

          <button
            type="button"
            className="header__cart"
            onClick={onCartClick}
            aria-label={`Корзина${totalCount > 0 ? `, товаров: ${totalCount}` : ""}`}
          >
            <img src={cartIcon} alt="" />
            {totalCount > 0 && (
              <span className="header__cart-badge">{totalCount}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
