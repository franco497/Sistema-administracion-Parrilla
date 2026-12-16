// src/components/Pagination.jsx
import React from "react";
import "./Pagination.css";

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <div className="paginacion">
      <button
        className="btn-pagina"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
      >
        ← Anterior
      </button>

      <span className="paginacion-info">
        Página {currentPage} de {totalPages}
      </span>

      <button
        className="btn-pagina"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
      >
        Siguiente →
      </button>
    </div>
  );
};

export default Pagination;
