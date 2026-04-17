const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.use((req, res, next) => {
  if (req.headers['x-forwarded-proto'] === 'http') {
    return res.redirect(301, 'https://' + req.headers.host + req.url);
  }
  next();
});
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({ store: new SQLiteStore({ db: 'sessions.sqlite', dir: './' }), secret: 'divokekmeny2024', resave: false, saveUninitialized: false, cookie: { maxAge: 604800000, secure: false } }));
app.use('/api/quest', require('./routes/questRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
const authRoutes = require('./routes/auth');
app.locals.db = require('./routes/auth').db;
const { db } = require('./routes/auth');
app.locals.db = db;
app.use('/', authRoutes);
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/quest', require('./routes/questRoutes'));

app.use(function(err, req, res, next) {
  console.error('EJS ERROR in:', err.message);
  if (err.filename) console.error('FILE:', err.filename);
  res.status(500).send('Chyba: ' + err.message);
});

app.listen(3000, () => console.log('Server bezi'));

// Automaticky zpracuj stavební frontu každých 10 sekund
const processBuildQueueAll = require('./routes/auth').processBuildQueueAll;
setInterval(() => {
  try { processBuildQueueAll(); } catch(e) { console.error("TICK ERROR:", e.message); }
}, 100);
