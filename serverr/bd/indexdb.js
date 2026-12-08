const Sequelize = require("sequelize");
const path = require("path");

require("dotenv").config({
  path: path.join(__dirname, "../.env"),
});

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    dialect: "mysql",
    host: process.env.DB_HOST || "localhost",
    logging: false,
    port: Number(process.env.DB_PORT || 3306),

    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  },
);

const userModules = require("./modules/user")(sequelize);
const plugs = require("./modules/plugs")(sequelize);
const basket = require("./modules/basket")(sequelize);
const purchasesModules = require("./modules/purchases")(sequelize);
const administratorModels = require("./modules/administrator")(sequelize);

basket.belongsTo(plugs, { foreignKey: "id_plant" });

module.exports = {
  sequelize,
  userModules,
  plugs,
  basket,
  purchasesModules,
  administratorModels,
};
