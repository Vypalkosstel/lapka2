const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({ store: new SQLiteStore({ db: 'sessions.sqlite', dir: './' }), secret: 'divokekmeny2024', resave: false, saveUninitialized: false, cookie: { maxAge: 604800000 } }));
const authRoutes = require('./routes/auth');
app.use('/', authRoutes);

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
