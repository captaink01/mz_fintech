const mongoose = require('mongoose');
async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  // A payment must never be accepted before the unique indexes exist.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}
module.exports = connectDB;
