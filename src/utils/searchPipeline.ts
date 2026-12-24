import {
  debounceTime,
  distinctUntilChanged,
  switchMap,
  type Observable,
} from 'rxjs';

export function createSearchPipeline<TQuery, TResult>(
  source: Observable<TQuery>,
  search: (query: TQuery) => Observable<TResult>,
  areEqual: (previous: TQuery, current: TQuery) => boolean,
  debounceMs = 180
): Observable<TResult> {
  return source.pipe(
    debounceTime(debounceMs),
    distinctUntilChanged(areEqual),
    switchMap(search)
  );
}
