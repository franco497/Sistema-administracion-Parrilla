// src/components/Footer.jsx
import "./Footer.css";

const Footer = () => {
  return (
    <footer className="footer-component">
      <div className="footer-container">
        <div className="footer-content">
          {/* Sección 1: Autor */}
          <div className="footer-section">
            <h3 className="footer-name"></h3>
          </div>

          {/* Sección 2: Contacto */}
          <div className="footer-section">
             <h3 className="footer-name"></h3> 
             <p className="contact-label"></p> 
            {/* <div className="contact-email"></div> */}
          </div>
        </div>
        <div className="footer-copyright">
          Sistema de Gestión de Parrilla Milver - Copyright © 2026
        </div>
      </div>
    </footer>
  );
};

export default Footer;
