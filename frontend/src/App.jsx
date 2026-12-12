import Footer from './components/Footer'
import './index.css'
import './css/Theme.css'
import Header from './components/Header'
import { Routes, Route, Navigate } from 'react-router-dom'

import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";

const Home = lazy(() => import("./pages/Home"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Rooms = lazy(() => import("./pages/Rooms"));
const Account = lazy(() => import("./pages/Account"));
const RoomDetail = lazy(() => import("./pages/RoomDetail"));
const Admin = lazy(() => import("./pages/Admin"));
const Reservations = lazy(() => import("./pages/Reservations"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Favorites = lazy(() => import("./pages/Favorites"));
const BookAStay = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.BookAStay }))
);
const Careers = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Careers }))
);
const Cancellation = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Cancellation }))
);
const FAQ = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.FAQ }))
);
const Gallery = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Gallery }))
);
const Offers = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Offers }))
);
const Privacy = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Privacy }))
);
const Reviews = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Reviews }))
);
const Terms = lazy(() =>
  import("./pages/FooterPages").then((pages) => ({ default: pages.Terms }))
);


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
            <Suspense
              fallback={
                <div
                  role="status"
                  style={{
                    minHeight: "50vh",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  Loading page…
                </div>
              }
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
            <Route path='/booking' element={<BookAStay />} />
            <Route path='/gallery' element={<Gallery />} />
            <Route path='/offers' element={<Offers />} />
            <Route path='/careers' element={<Careers />} />
            <Route path='/reviews' element={<Reviews />} />
            <Route path='/faq' element={<FAQ />} />
            <Route path='/privacy' element={<Privacy />} />
            <Route path='/terms' element={<Terms />} />
            <Route path='/cancellation' element={<Cancellation />} />
              </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
       </main>
      {!isAdminRoute && <Footer/>}
    </div>
  )
}

export default App
