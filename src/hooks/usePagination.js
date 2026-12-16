// src/hooks/usePagination.js
import { useState, useMemo } from "react";

export const usePagination = (items, { itemsPerPage = 10 } = {}) => {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return items.slice(start, start + itemsPerPage);
  }, [items, safePage, itemsPerPage]);

  return {
    currentPage: safePage,
    totalPages,
    paginatedItems,
    setCurrentPage,
  };
};
