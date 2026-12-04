const express = require("express");
const PORT = process.env.PORT || 40000;
const app = express();

const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const multer = require("multer");
const {
  CountObject7DaysAgo,
} = require("../front/src/utils/CountObject7DaysAgo");
const { Op, Sequelize, where } = require("sequelize");
require("dotenv").config();

const {
  validateFormRegistration,
} = require("./validations/validationRegistrations");
const {
  validateFormUpdateUserData,
} = require("./validations/validationsUpdateUserData");
const { createJWT } = require("./createJWT");
const {
  userModules,
  plugs,
  basket,
  purchasesModules,
} = require("./bd/indexdb");

// КОД ДЛЯ ХРАНЕНИЯ КАРТИНОК

let uploadProductImage, getCategoryFolderName, uploadsDir, allowedImageTypes;

const multerFunction = () => {
  // Папка для изображений товаров
  uploadsDir = path.join(__dirname, "uploads");

  fs.mkdirSync(uploadsDir, { recursive: true });

  // Разрешённые форматы изображений
  allowedImageTypes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
  };
  // Multer сохраняет файл в оперативную память.
  // На диск мы запишем его уже после определения категории.
  const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
      fileSize: 5 * 1024 * 1024,
    },

    fileFilter: (req, file, cb) => {
      if (!allowedImageTypes[file.mimetype]) {
        return cb(new Error("Разрешены только изображения JPG, PNG и WEBP"));
      }

      cb(null, true);
    },
  });

  // Обработка ошибок загрузки
  uploadProductImage = (req, res, next) => {
    upload.single("image")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          message: err.message,
        });
      }

      next();
    });
  };

  // Транслитерация русских букв для названий папок
  const transliterationMap = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "yo",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "kh",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "shch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya",
  };

  // Формирование безопасного имени папки по категории
  getCategoryFolderName = (category) => {
    const normalized = category.trim().toLowerCase().normalize("NFC");

    const transliterated = normalized.replace(/[а-яё]/g, (char) => {
      return transliterationMap[char] || "";
    });

    const slug = transliterated
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);

    // Хеш предотвращает совпадение имён разных категорий
    const hash = crypto
      .createHash("sha1")
      .update(normalized)
      .digest("hex")
      .slice(0, 8);

    return `${slug || "category"}-${hash}`;
  };

  // Раздача изображений через HTTP
  app.use("/uploads", express.static(uploadsDir));
};
multerFunction();

app.use(express.json());

// ЭНДПОИНТЫ
app.get("/", async (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  const html = await fs.readFileSync(path.join(__dirname, "index.html"));
  res.send(html);
});

app.post("/api/regisration_user", async (req, res) => {
  try {
    const result = await validateFormRegistration(req.body);
    if (!result.isValid) {
      console.log("Не удачная валидация -", result);
      return res.status(500).json({
        isValidation: false,
        error: result.errors,
      });
    }
    const user = userModules.build({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
      phone: req.body.phone,
    });

    const hash = await bcrypt.hash(req.body.password, 12);
    user.password = hash;
    await user.save();
    const payload = {
      id_user: user.id_user,
      email: user.email,
      name: user.name,
      phone: user.phone,
    };
    const token = createJWT(payload);
    console.log("Создан новый пользователь");
    res.status(200).json({ isValidation: true, token });
  } catch (err) {
    console.log(
      "Ошибка сервера, невозможно зарегистрировать пользователя",
      -err,
    );
    return res.status(500).json({
      isValidation: false,
      error: err,
      message: "Ошибка сервера, невозможно зарегистрировать пользователя",
    });
  }
});

app.post("/api/autarization", async (req, res) => {
  let token;
  const user = await userModules.findOne({
    where: {
      email: req.body.email,
    },
    raw: true,
  });

  if (user) {
    const isPassword = await bcrypt.compare(req.body.password, user.password);
    if (isPassword) {
      let payload;
      if (user.email == "eldarsibrimov18@gmail.com") {
        payload = {
          id_user: user.id_user,
          email: user.email,
          name: user.name,
          phone: user.phone,
          role: "Администратор",
        };
      } else {
        payload = {
          id_user: user.id_user,
          email: user.email,
          name: user.name,
          phone: user.phone,
        };
      }

      token = createJWT(payload);
    } else {
      res.status(404).json({
        isValidation: false,
        message: "Не правильная почта или пароль",
      });
    }
  } else {
    res.status(404).json({
      isValidation: false,
      message: "Не правильная почта или пароль",
    });
  }
  res.status(200).json({ isValidation: true, token });
});
app.get("/api/show_all_users", async (req, res) => {
  try {
    const allUserData = await userModules.findAll({
      attributes: {
        exclude: ["password"],
      },
    });
    if (allUserData.length == 0) {
      return res
        .status(500)
        .json({ message: "В бд нет ни одного пользователя", findUser: false });
    } else {
      return res.status(200).json({ findUser: true, allUserData });
    }
  } catch (err) {
    console.log(
      "Не удалось прочесть БД, невозможно вывести пользователей",
      err,
    );
    return res.status(500).json({
      message: "Не удалось прочесть БД, невозможно вывести пользователей",
      findUser: false,
    });
  }
});
app.put("/api/update_user_data", async (req, res) => {
  const { name, email, phone, id_user } = req.body;
  const validateFormRegistrationUpdateUserData =
    await validateFormUpdateUserData({ name, email, phone }, { id_user });
  if (!validateFormRegistrationUpdateUserData.isValid) {
    return res.status(400).json({
      isValidation: false,
      errors: validateFormRegistrationUpdateUserData.errors,
    });
  }
  await userModules.update(
    { name, email, phone },
    {
      where: {
        id_user,
      },
    },
  );
  const token = createJWT(id_user, email, name, phone);
  console.log("Пользователь изменил свои данные");

  res.status(200).json({
    message: "Пользователь изменил свои данные",
    token,
    isValidation: true,
  });
});

app.put("/api/update_user_basket", async (req, res) => {
  try {
    const { id_user, id_plant, delta } = req.body;
    const entryBasketTable = await basket.findOne({
      where: {
        id_user,
        id_plant,
      },
      raw: true,
    });

    if (entryBasketTable == null) {
      await basket.create({
        id_user,
        id_plant,
        count_plant: 1,
      });
      return res.status(200).json({ message: "Создана запись в БД" });
    } else {
      await basket.update(
        { count_plant: entryBasketTable.count_plant + delta },
        { where: { id_user, id_plant } },
      );
      return res.status(200).json({ message: "Корзина обновлена" });
    }
  } catch (err) {
    console.log("Произошла внутряняя ошибка сервера", -err);
    res.status(500).json({ message: "Произошла внутряняя ошибка сервера" });
  }
});

app.post("/api/show_user_basket", async (req, res) => {
  try {
    const { id_user } = req.body;
    const data = await basket.findAll({
      where: {
        id_user,
      },
      include: [
        {
          model: plugs,
          attributes: ["id_plant", "name", "price", "url_link"],
        },
      ],
      raw: true,
    });
    if (data.length === 0) {
      return res.status(200).json({ message: "Ваша корзина пуста" });
    } else {
      return res.status(200).json({ data });
    }
  } catch (err) {
    console.log("Произошла внутряняя ошибка сервера", -err);
    res.status(500).json({ message: "Произошла внутряняя ошибка сервера" });
  }
});

app.post("/api/add_purchases_user", async (req, res) => {
  try {
    const { id_user, items } = req.body;
    const total_sum = items.reduce(
      (sum, item) => sum + item.price * item.qty,
      0,
    );

    const purchases = await purchasesModules.create({
      id_user,
      plants_data: JSON.stringify(items),
      status: "В обработке",
      total_sum,
    });

    await basket.destroy({ where: { id_user } });
    res.status(200).json({ message: "Добавлен новый заказ" });
  } catch (err) {
    console.log("Произошла внутряняя ошибка сервера", err);
    res.status(500).json({ message: "Произошла внутряняя ошибка сервера" });
  }
});

app.get("/api/show_all_purchases_user/:id", async (req, res) => {
  try {
    let userDataOnBD;
    const id_user = req.params.id;
    if (id_user == -1) {
      userDataOnBD = await purchasesModules.findAll({
        raw: true,
      });
    } else {
      userDataOnBD = await purchasesModules.findAll({
        where: {
          id_user,
        },
        raw: true,
      });
    }

    for (let index = 0; index < userDataOnBD.length; index++) {
      const plantsData = userDataOnBD[index].plants_data;

      if (typeof plantsData === "string") {
        userDataOnBD[index].plants_data = JSON.parse(plantsData);
      } else if (plantsData && typeof plantsData === "object") {
        userDataOnBD[index].plants_data = plantsData;
      } else {
        userDataOnBD[index].plants_data = [];
      }
    }
    res.status(200).json({ userDataOnBD });
  } catch (err) {
    console.log("Произошла внутряняя ошибка сервера", err);
    res.status(500).json({ message: "Произошла внутряняя ошибка сервера" });
  }
});

app.get("/api/show_plants", async (req, res) => {
  try {
    const plants = await plugs.findAll({
      raw: true,
    });
    let plantsSendToFront = [];
    let plantObject;
    for (let index = 0; index < plants.length; index++) {
      plantObject = {
        id: plants[index].id_plant,
        name: plants[index].name,
        price: plants[index].price,
        category: plants[index].type,
        description: plants[index].description,
        care: {
          light: plants[index].light,
          water: plants[index].watering,
          humidity: plants[index].humidity,
          temp: plants[index].temperature,
        },
        img: plants[index].url_link,
        url_link: plants[index].url_link,
      };
      plantsSendToFront.push(plantObject);
    }

    res.status(200).json({ plantsSendToFront });
  } catch (err) {
    res.status(404).json({
      message: "Произошла ошибка сервера, невозможно отправить список растений",
    });
  }
});

app.post("/api/add_plant", uploadProductImage, async (req, res) => {
  let savedImagePath = null;

  try {
    const {
      type,
      name,
      description,
      price,
      light,
      watering,
      humidity,
      temperature,
    } = req.body;

    // Проверяем изображение
    if (!req.file) {
      return res.status(400).json({
        message: "Необходимо загрузить изображение товара",
      });
    }

    // Подготавливаем данные
    const plantData = {
      type: typeof type === "string" ? type.trim() : "",
      name: typeof name === "string" ? name.trim() : "",
      description: typeof description === "string" ? description.trim() : "",
      price: Number(price),
      light: typeof light === "string" ? light.trim() : "",
      watering: typeof watering === "string" ? watering.trim() : "",
      humidity: typeof humidity === "string" ? humidity.trim() : "",
      temperature: typeof temperature === "string" ? temperature.trim() : "",
    };

    // Проверяем обязательные поля
    if (
      !plantData.type ||
      !plantData.name ||
      !plantData.description ||
      !plantData.light ||
      !plantData.watering ||
      !plantData.humidity ||
      !plantData.temperature ||
      !Number.isFinite(plantData.price) ||
      plantData.price <= 0
    ) {
      return res.status(400).json({
        message: "Проверьте правильность заполнения формы",
      });
    }

    // Проверяем длину значений согласно структуре БД
    if (
      plantData.type.length > 50 ||
      plantData.name.length > 50 ||
      plantData.light.length > 100 ||
      plantData.watering.length > 100 ||
      plantData.humidity.length > 50 ||
      plantData.temperature.length > 50
    ) {
      return res.status(400).json({
        message: "Одно или несколько полей превышают допустимую длину",
      });
    }

    // Определяем категорию
    const categoryFolder = getCategoryFolderName(plantData.type);

    // Создаём папку категории
    const categoryDir = path.join(uploadsDir, categoryFolder);

    await fs.promises.mkdir(categoryDir, {
      recursive: true,
    });

    // Формируем имя изображения
    const extension = allowedImageTypes[req.file.mimetype];

    const filename = crypto.randomBytes(12).toString("hex") + extension;

    savedImagePath = path.join(categoryDir, filename);

    // Сохраняем изображение в папку категории
    await fs.promises.writeFile(savedImagePath, req.file.buffer, {
      flag: "wx",
    });

    // Путь, который будет храниться в БД
    const url_link = `/uploads/${categoryFolder}/${filename}`;

    const today = new Date().toISOString().slice(0, 10);

    // Создаём запись в БД
    const newPlant = await plugs.create({
      type: plantData.type,
      name: plantData.name,
      description: plantData.description,
      price: plantData.price,
      light: plantData.light,
      watering: plantData.watering,
      humidity: plantData.humidity,
      temperature: plantData.temperature,
      url_link,
      createdAt: today,
      updatedAt: today,
    });

    console.log(
      `Добавлен товар "${plantData.name}" в категорию "${plantData.type}"`,
    );

    return res.status(201).json({
      message: "Товар успешно добавлен",
      plant: newPlant,
    });
  } catch (err) {
    console.error("Ошибка добавления товара:", err);

    // Удаляем файл, если произошла ошибка при записи в БД
    if (savedImagePath) {
      await fs.promises.unlink(savedImagePath).catch(() => {});
    }

    return res.status(500).json({
      message: "Не удалось добавить товар",
    });
  }
});

app.delete("/api/remove_plant/:id", async (req, res) => {
  try {
    const id_plant = Number(req.params.id);

    if (!Number.isInteger(id_plant) || id_plant <= 0) {
      return res.status(400).json({
        message: "Некорректный ID товара",
      });
    }

    // Находим товар
    const plant = await plugs.findOne({
      where: {
        id_plant,
      },
      raw: true,
    });

    if (!plant) {
      return res.status(404).json({
        message: "Товар не найден",
      });
    }

    // Удаляем товар из корзин пользователей
    await basket.destroy({
      where: {
        id_plant,
      },
    });

    // Удаляем товар из БД
    await plugs.destroy({
      where: {
        id_plant,
      },
    });

    // Удаляем изображение с диска
    if (plant.url_link && plant.url_link.startsWith("/uploads/")) {
      const relativePath = plant.url_link.slice("/uploads/".length);

      const imagePath = path.resolve(uploadsDir, relativePath);
      const uploadsRoot = path.resolve(uploadsDir);

      // Защита от выхода за пределы папки uploads
      if (imagePath.startsWith(uploadsRoot + path.sep)) {
        await fs.promises.unlink(imagePath).catch((err) => {
          if (err.code !== "ENOENT") {
            console.error("Ошибка удаления изображения:", err);
          }
        });

        // Пытаемся удалить папку категории, если она пустая
        const categoryDir = path.dirname(imagePath);

        if (categoryDir !== uploadsRoot) {
          await fs.promises.rmdir(categoryDir).catch((err) => {
            if (err.code !== "ENOTEMPTY" && err.code !== "ENOENT") {
              console.error("Ошибка удаления папки категории:", err);
            }
          });
        }
      }
    }

    console.log("Удалён товар:", plant.name);

    return res.status(200).json({
      message: "Товар успешно удалён",
    });
  } catch (err) {
    console.error("Ошибка удаления товара:", err);

    return res.status(500).json({
      message: "Не удалось удалить товар",
    });
  }
});

app.get("/api/most_popular_plants", async (req, res) => {
  try {
    const purchasesAllData = await purchasesModules.findAll({
      raw: true,
    });
    const plants_data_id = purchasesAllData.map((purchasses) => {
      if (typeof purchasses.plants_data === "string") {
        return JSON.parse(purchasses.plants_data)[0].id;
      } else if (typeof purchasses.plants_data === "object") {
        return purchasses.plants_data[0].id;
      }
    });

    const counts = plants_data_id.reduce((acc, number) => {
      acc[number] = (acc[number] || 0) + 1;
      return acc;
    }, {});
    const top4 = Object.entries(counts)
      .map(([num, count]) => ({ id: Number(num), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
    let bestsellers = [];
    for (let index = 0; index < top4.length; index++) {
      const bestseller = await plugs.findOne({
        where: {
          id_plant: top4[index].id,
        },
        raw: true,
      });
      bestsellers.push(bestseller);
    }
    res.status(200).json({ bestsellers });
  } catch (err) {
    console.log("Произошла внутрянее ошибка сервера", err);
    res.status(500).json({ message: "Произошла внутрянее ошибка сервера" });
  }
});

app.post("/api/remove_plant_in_basket", async (req, res) => {
  try {
    const { id_user, id_plant } = req.body;
    await basket.destroy({ where: { id_user, id_plant } });
    res.status(200).json({ message: "запись из корзины удалена" });
  } catch (err) {
    res.status(500).json({ message: "Внутреняя ошибка сервера", err });
  }
});

app.post("/api/remove_all_basket", async (req, res) => {
  try {
    const { id_user } = req.body;
    await basket.destroy({ where: { id_user } });
    res.status(200).json({ message: "Корзина удалена" });
  } catch (err) {
    console.log("Произошла внутряняя ошибка сервера", err);
    res.status(500).json({ message: "Произошла внутряняя ошибка сервера" });
  }
});

app.get("/api/get_static_data_admin", async (req, res) => {
  try {
    let mockStats = [];
    function pushMockStats(label, value, trend) {
      mockStats.push({
        label,
        value,
        trend,
      });
    }
    async function countingObjects(sequelizeObject) {
      const countSequelizeObjectNew = await sequelizeObject.count({
        where: {
          createdAt: {
            [Op.gte]: CountObject7DaysAgo(),
          },
        },
      });
      const countSequelizeObjectAll = await sequelizeObject.count();
      return [countSequelizeObjectAll, countSequelizeObjectNew];
    }

    function revenueСalculation(dataRevenue) {
      const quantityRevenue = dataRevenue.reduce((accumulator, item) => {
        if (item.status == "Доставлен") {
          const dataPlant =
            typeof item.plants_data === "string"
              ? JSON.parse(item.plants_data)
              : item.plants_data;
          accumulator += dataPlant[0].price * dataPlant[0].qty;
        }
        return accumulator;
      }, 0);
      return `$${Math.floor(quantityRevenue)}`;
    }

    const purchasesAllData = await purchasesModules.findAll({
      raw: true,
    });

    const purchasesNewData = await purchasesModules.findAll({
      where: {
        createdAt: {
          [Op.gte]: CountObject7DaysAgo(),
        },
      },
      raw: true,
    });

    const allRevenue = revenueСalculation(purchasesAllData);
    const newRevenue = revenueСalculation(purchasesNewData);

    const countUser = await countingObjects(userModules);
    const countPurchases = await countingObjects(purchasesModules);
    const countPlugs = await countingObjects(plugs);

    pushMockStats("Пользователи", countUser[0], countUser[1]);
    pushMockStats("Заказы", countPurchases[0], countPurchases[1]);
    pushMockStats("Товары", countPlugs[0], countPlugs[1]);
    pushMockStats("Заказы", allRevenue, newRevenue);

    res.status(200).json({ mockStats });
  } catch (err) {
    console.log(
      "Ошибка сервера, невозможно получить статистику для администратора",
      -err,
    );
    res.status(500).json({
      error: err,
      message:
        "Ошибка сервера, невозможно получить статистику для администратора",
    });
  }
});

app.listen(PORT, () => console.log(`Сервер запущен на порту - ${PORT}`));
