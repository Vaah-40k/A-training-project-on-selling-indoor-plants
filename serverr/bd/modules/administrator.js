const { DataTypes } = require("sequelize");
module.exports = function (sequelize) {
  return sequelize.define(
    "administrator",
    {
      id_admin: {
        primaryKey: true,
        autoIncrement: true,
        type: DataTypes.INTEGER,
      },
      name: {
        type: DataTypes.STRING,
      },
      password: {
        type: DataTypes.STRING,
      },
      password: {
        type: DataTypes.STRING,
      },
    },
    {
      tableName: "administrator",
    },
  );
};
