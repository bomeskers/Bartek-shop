import { clx } from "@modules/common/components/ui"
import Form from "next/form"

type SearchFormProps = {
  countryCode: string
  defaultValue?: string
  className?: string
}

/** Client navigation with a native GET fallback for browsers without JS. */
const SearchForm = ({ countryCode, defaultValue, className }: SearchFormProps) => (
  <Form
    role="search"
    action={`/${countryCode}/search`}
    className={clx("flex gap-2", className)}
    {...{
      toolname: "search_products",
      tooldescription: "Search the store's products by keyword",
    }}
  >
    <label htmlFor="search-q" className="sr-only">
      Search products
    </label>
    <input
      id="search-q"
      type="search"
      name="q"
      defaultValue={defaultValue}
      placeholder="Search products"
      className="flex-1 h-10 px-4 border rounded-md border-ui-border-base bg-ui-bg-field txt-compact-medium"
    />
    <button
      type="submit"
      className="h-10 px-4 rounded-md bg-black text-white hover:bg-gray-800"
    >
      Search
    </button>
  </Form>
)

export default SearchForm
