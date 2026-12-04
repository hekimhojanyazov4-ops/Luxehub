import NavBar from './NavBar'
import '../css/Header.css'

const Header = ({ theme, onThemeChange }) => {
  return (
    <header className='header'>
          <NavBar theme={theme} onThemeChange={onThemeChange} />
    </header>
  )
}

export default Header
