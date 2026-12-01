"use client"
import { Pagination } from '@/components/cells/Pagination/Pagination';
import { usePagination } from "@/hooks/usePagination"

export const ReviewPagination = ({ pages }: { pages: number }) => {
  const { currentPage, setPage } = usePagination()

  const setPageHandler = (page: number) => {
    setPage(`${page}`)
  }
  return (
    <div className="mt-6 flex justify-center">
      <Pagination
        pages={pages}
        setPage={setPageHandler}
        currentPage={currentPage}
      />
    </div>
  )
}
