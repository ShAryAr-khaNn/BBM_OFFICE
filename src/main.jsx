import React from 'react';
import { createRoot } from 'react-dom/client';
import './fonts/fonts.css';
import './styles.css';
import App from './App.jsx';
import { start } from './lib/sync.js';
import { startApp } from './lib/install.js';
import { load, newDay, setUi, toast } from './lib/state.js';

startApp();
createRoot(document.getElementById('root')).render(<App />);
start({ load, toast, newDay, msg: msg => setUi({ msg }), role: role => setUi({ role }), login: login => setUi({ login }) });
