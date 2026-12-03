import { useState } from 'react';

export default function LogoInteliPro({ size = 34 }) {
    const [fallo, setFallo] = useState(false);

    if (!fallo) {
        return (
            <img
                src="/productos/logo.png"
                alt="InteliPro"
                style={{
                    width: `${size}px`,
                    height: `${size}px`,
                    objectFit: 'contain',
                    display: 'block',
                    borderRadius: '6px',
                }}
                onError={() => setFallo(true)}
            />
        );
    }

    return (
        <div
            style={{
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: '8px',
                background: '#72143e',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: `${Math.round(size * 0.42)}px`,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
            }}
        >
            IP
        </div>
    );
}