import { FiAirplay, FiArrowRight, FiMessageSquare, FiPaperclip, FiSend } from 'react-icons/fi'
import '../css/Contact.css'
import { LuMail, LuMessageSquare, LuContact } from 'react-icons/lu'


const Contact = () => {



  return (
      <div className='contact-wrapper'>
          <div className="form-box">
              <form className="contact-form">
             <h1 className='contact-form-title'>Contact with us <LuContact/></h1>
              <div className="form-element">
                  <label htmlFor="email" className='form-element-label' ><LuMail/>Email:</label>
                   <input className='email-input' name='email' type="email" placeholder='example@mail.ru' required={true} />
             </div>
              <div className="form-element">
                  <label className='form-element-label' htmlFor="message"><LuMessageSquare/>Message: </label>
                   <textarea placeholder='Write something...' name='message' required={true} className="message"/>  
              </div>
              <button className='send-btn'>Send <FiSend/> </button>
          </form>
          </div>
          <div className="review-box"></div>
    </div>
  )
}

export default Contact
