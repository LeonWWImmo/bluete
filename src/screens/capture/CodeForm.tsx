import { useState } from 'react';
import { isProductCode } from '../../domain/productCode';

const FULL_LENGTH = 13;

export function CodeForm({ onCode }: { onCode: (code: string) => void }) {
  const [code, setCode] = useState('');
  const isValid = isProductCode(code);
  return (
    <>
      <form
        className="code-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isValid) onCode(code);
        }}
      >
        <input
          inputMode="numeric"
          placeholder="Nummer eintippen"
          aria-label="Nummer unter dem Strichcode"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        />
        <button type="submit" className="button" disabled={!isValid}>
          Suchen
        </button>
      </form>
      {code.length >= FULL_LENGTH && !isValid && (
        <p className="error" role="alert">
          Diese Nummer stimmt nicht, prüf die Ziffern.
        </p>
      )}
    </>
  );
}
