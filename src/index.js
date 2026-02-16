const express = require('express');
const cors = require('cors');
const presenterRoutes = require('./routes/presenterRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/', presenterRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
