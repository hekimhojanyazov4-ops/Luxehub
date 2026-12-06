import Footer from './components/Footer'
import './index.css'
import './css/Theme.css'
import Header from './components/Header'
import Home  from './pages/Home'
import { Routes, Route, Navigate } from 'react-router-dom'
import About from './pages/About'
import Contact from './pages/Contact'
import Rooms from './pages/Rooms'
import Account from './pages/Account'
import RoomDetail from './pages/RoomDetail'
import Admin from './pages/Admin'
import Reservations from './pages/Reservations'
import VerifyEmail from './pages/VerifyEmail'
import Favorites from './pages/Favorites'

import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";



const App = () => {
  const location = useLocation();
  const isAdminRoute =
    location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("luxehub-theme");
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("luxehub-theme", theme);
  }, [theme]);

  return (
    <div className='app' data-theme={theme}>
      {!isAdminRoute && <Header theme={theme} onThemeChange={setTheme} />}
      <main className="main">
        <AnimatePresence mode='wait'>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Routes location={location}>
            <Route path='/' element={<Home />}></Route>
            <Route path='/home' element={<Navigate to="/" replace />} />
            <Route path='*' element={<div style={{ padding: '4rem', textAlign: 'center', fontSize: '70px', fontFamily: 'Arial', fontWeight: 'bolder', color: 'goldenrod' }}>Page not found</div>} />
            <Route path='/about' element={<About />}></Route>
            <Route path='/rooms' element={<Rooms />}></Route>
            <Route path='/rooms/:id' element={<RoomDetail />}></Route>
            <Route
              path='/admin'
              element={<Admin theme={theme} onThemeChange={setTheme} />}
            ></Route>
            <Route path='/reservations' element={<Reservations />}></Route>
            <Route path='/verify-email' element={<VerifyEmail />}></Route>
            <Route path='/contact' element={<Contact/>}></Route>
            <Route path='/account' element={<Account/>}></Route>
            <Route path='/favorites' element={<Favorites/>}></Route>
            </Routes>
          </motion.div>
        </AnimatePresence>
       </main>
      {!isAdminRoute && <Footer/>}
    </div>
  )
}

export default App
