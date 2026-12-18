import { cloneElement, useId } from 'react';

/**
 * Label + input + error message, wired up for screen readers: the label is
 * linked with htmlFor/id, the error with aria-describedby, and the input is
 * marked aria-invalid while it has an error.
 */
export default function FormField({ label, error, children }) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, {
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && <small id={errorId} className="error-text">{error}</small>}
    </div>
  );
}
