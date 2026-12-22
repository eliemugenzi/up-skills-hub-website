import { UrlSearch } from '@/components/dashboard/url-search';

/** Ad7 search: changing it closes the open registration unless another was opened since. */
export function RegistrationSearch({ label, placeholder }: { label: string; placeholder: string }) {
  return (
    <UrlSearch
      id="registration-search"
      label={label}
      placeholder={placeholder}
      resetParams={['id']}
    />
  );
}
