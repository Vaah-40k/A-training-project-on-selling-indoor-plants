const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Загружаем настройки БД из serverr/.env
// Важно: ДО подключения Sequelize-моделей!
require("dotenv").config({
  path: path.join(__dirname, ".env"),
});

const { plugs } = require("./bd/indexdb");

// Папка с исходными изображениями
const importImagesDir = path.join(__dirname, "import-images");

// Папка для итоговых изображений
const uploadsDir = path.join(__dirname, "uploads");

// CSV-файл соответствия id_plant -> изображение
const mappingCsvPath = path.join(__dirname, "plant_image_mapping.csv");

const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

// Транслитерация русских букв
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

// Формирование названия папки категории
// Должно совпадать с функцией в server.js
const getCategoryFolderName = (category) => {
  const normalized = String(category).trim().toLowerCase().normalize("NFC");

  const transliterated = normalized.replace(/[а-яё]/g, (char) => {
    return transliterationMap[char] || "";
  });

  const slug = transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const hash = crypto
    .createHash("sha1")
    .update(normalized)
    .digest("hex")
    .slice(0, 8);

  return `${slug || "category"}-${hash}`;
};

// CSV-парсер с поддержкой кавычек
const parseCsvLine = (line) => {
  const result = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"' && insideQuotes && line[i + 1] === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      result.push(value);
      value = "";
    } else {
      value += char;
    }
  }

  result.push(value);

  return result;
};

// Чтение CSV
const readMappingCsv = () => {
  if (!fs.existsSync(mappingCsvPath)) {
    throw new Error(`Не найден файл ${mappingCsvPath}`);
  }

  const content = fs
    .readFileSync(mappingCsvPath, "utf8")
    .replace(/^\uFEFF/, "");

  const lines = content.split(/\r?\n/).filter((line) => line.trim());

  if (lines.length < 2) {
    throw new Error("CSV пустой");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());

  const idIndex = headers.indexOf("id_plant");
  const categoryIndex = headers.indexOf("category");
  const productNameIndex = headers.indexOf("product_name");
  const fileIndex = headers.indexOf("image_file");

  if ([idIndex, categoryIndex, productNameIndex, fileIndex].includes(-1)) {
    throw new Error("Проверь заголовки CSV");
  }

  return lines.slice(1).map((line, index) => {
    const columns = parseCsvLine(line);

    return {
      lineNumber: index + 2,
      id_plant: (columns[idIndex] || "").trim(),
      category: (columns[categoryIndex] || "").trim(),
      product_name: (columns[productNameIndex] || "").trim(),
      image_file: (columns[fileIndex] || "").trim(),
    };
  });
};

// Основная функция импорта
async function main() {
  const copiedFiles = [];
  const updatedProducts = [];

  try {
    await fs.promises.mkdir(uploadsDir, {
      recursive: true,
    });

    const mapping = readMappingCsv();

    // Проверяем подключение к БД
    if (plugs.sequelize) {
      const dbConfig = plugs.sequelize.config || {};

      console.log(
        `Подключение к БД: ${
          dbConfig.host || "не указан"
        }:${dbConfig.port || 3310}/${dbConfig.database || "не указана"}`,
      );

      await plugs.sequelize.authenticate();
    }

    // Получаем товары из БД
    const databasePlants = await plugs.findAll({
      attributes: ["id_plant", "type", "url_link"],
      order: [["id_plant", "ASC"]],
      raw: true,
    });

    const plantsById = new Map(
      databasePlants.map((plant) => [Number(plant.id_plant), plant]),
    );

    const seenIds = new Set();
    const seenFiles = new Set();

    const prepared = [];
    const errors = [];

    // Проверяем соответствия CSV и файлов
    for (const row of mapping) {
      const rawId = String(row.id_plant || "").trim();

      const productName = String(row.product_name || "")
        .trim()
        .toLocaleLowerCase("ru-RU");

      const normalizedRawId = rawId.toLocaleLowerCase("ru-RU");

      // Пропускаем Агаву: товар удалён из БД
      if (productName === "агава" || normalizedRawId === "агава") {
        console.log(
          `Строка ${row.lineNumber}: Агава удалена из БД, пропускаем`,
        );
        continue;
      }

      const idPlant = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

      if (!Number.isInteger(idPlant) || idPlant <= 0) {
        if (!rawId && !row.image_file && !row.category && !row.product_name) {
          continue;
        }

        errors.push(
          `Строка ${row.lineNumber}: некорректный id_plant "${rawId || "пусто"}"`,
        );
        continue;
      }

      if (seenIds.has(idPlant)) {
        errors.push(
          `Строка ${row.lineNumber}: id_plant ${idPlant} повторяется`,
        );
        continue;
      }

      seenIds.add(idPlant);

      const plant = plantsById.get(idPlant);

      if (!plant) {
        errors.push(`Строка ${row.lineNumber}: товара id=${idPlant} нет в БД`);
        continue;
      }

      if (row.category !== plant.type) {
        errors.push(
          `Строка ${row.lineNumber}: категория CSV "${row.category}" ` +
            `не совпадает с БД "${plant.type}" для id=${idPlant}`,
        );
        continue;
      }

      if (!row.image_file) {
        console.log(`Товар id=${idPlant}: изображения нет, пропускаем`);
        continue;
      }

      const normalizedRelativePath = row.image_file.replace(/\\/g, "/");

      const sourcePath = path.resolve(importImagesDir, normalizedRelativePath);

      if (!sourcePath.startsWith(importImagesDir + path.sep)) {
        errors.push(`Строка ${row.lineNumber}: недопустимый путь к файлу`);
        continue;
      }

      const extension = path.extname(sourcePath).toLowerCase();

      if (!allowedExtensions.has(extension)) {
        errors.push(
          `Строка ${row.lineNumber}: неподдерживаемый формат ${extension}`,
        );
        continue;
      }

      if (seenFiles.has(normalizedRelativePath)) {
        errors.push(`Строка ${row.lineNumber}: файл используется повторно`);
        continue;
      }

      seenFiles.add(normalizedRelativePath);

      try {
        const stat = await fs.promises.stat(sourcePath);

        if (!stat.isFile()) {
          errors.push(`Строка ${row.lineNumber}: это не файл`);
          continue;
        }
      } catch {
        errors.push(
          `Строка ${row.lineNumber}: файл не найден: ${normalizedRelativePath}`,
        );
        continue;
      }

      prepared.push({
        id_plant: idPlant,
        category: plant.type,
        sourcePath,
        extension,
        oldUrl: plant.url_link,
      });
    }

    // Если есть ошибки, ничего не импортируем
    if (errors.length > 0) {
      throw new Error("Проверка не пройдена:\n- " + errors.join("\n- "));
    }

    console.log(
      `Проверка пройдена. Подготовлено изображений: ${prepared.length}`,
    );

    // Копируем изображения по папкам категорий
    // До этого момента БД не изменяется.
    for (const item of prepared) {
      const categoryFolder = getCategoryFolderName(item.category);

      const categoryDir = path.join(uploadsDir, categoryFolder);

      await fs.promises.mkdir(categoryDir, {
        recursive: true,
      });

      const filename =
        `plant-${item.id_plant}-` +
        `${crypto.randomBytes(6).toString("hex")}` +
        item.extension;

      const destinationPath = path.join(categoryDir, filename);

      await fs.promises.copyFile(
        item.sourcePath,
        destinationPath,
        fs.constants.COPYFILE_EXCL,
      );

      copiedFiles.push(destinationPath);

      item.newUrl = `/uploads/${categoryFolder}/${filename}`;
    }

    // После копирования обновляем БД
    for (const item of prepared) {
      await plugs.update(
        {
          url_link: item.newUrl,
        },
        {
          where: {
            id_plant: item.id_plant,
          },
        },
      );

      updatedProducts.push(item);

      console.log(`Товар ${item.id_plant}: ${item.newUrl}`);
    }

    console.log(`\nГотово! Обновлено товаров: ${updatedProducts.length}`);

    console.log(
      `Пропущено товаров без изображения: ${mapping.length - prepared.length}`,
    );
  } catch (error) {
    console.error("\nОшибка импорта:", error.message);

    // Если обновление БД прервалось,
    // восстанавливаем старые URL.
    for (const item of updatedProducts.reverse()) {
      try {
        await plugs.update(
          {
            url_link: item.oldUrl,
          },
          {
            where: {
              id_plant: item.id_plant,
            },
          },
        );
      } catch (rollbackError) {
        console.error(
          `Не удалось восстановить url_link товара ${item.id_plant}:`,
          rollbackError.message,
        );
      }
    }

    // Удаляем скопированные файлы при ошибке
    for (const filePath of copiedFiles) {
      await fs.promises.unlink(filePath).catch(() => {});
    }

    process.exitCode = 1;
  } finally {
    // Закрываем соединение с БД
    if (plugs.sequelize && typeof plugs.sequelize.close === "function") {
      await plugs.sequelize.close().catch((err) => {
        console.error("Не удалось закрыть соединение с БД:", err.message);
      });
    }
  }
}

main();
