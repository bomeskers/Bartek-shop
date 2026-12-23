"use client"

import { pushDataLayer } from "@lib/analytics/data-layer"
import { useEffect, useRef } from "react"

const SearchTracker = ({
  query,
  resultCount,
}: {
  query: string
  resultCount: number
}) => {
  const lastQuery = useRef("")

  useEffect(() => {
    if (!query || lastQuery.current === query) {
      return
    }

    lastQuery.current = query
    pushDataLayer({
      event: "search",
      search_term: query,
      result_count: resultCount,
    })
  }, [query, resultCount])

  return null
}

export default SearchTracker
