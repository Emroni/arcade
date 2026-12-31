'use client';
import { useConnection } from '@/contexts/Connection/Connection';
import { PlayerButton } from '@/types';
import _ from 'lodash';
import { TouchEvent, useEffect, useMemo, useRef, useState } from 'react';
import useResizeObserver from 'use-resize-observer';
import { Icon } from '../Icon/Icon';
import { PlayerControllerProps } from './PlayerController.types';

const joystickReset = {
    angle: 0,
    force: 0,
    radius: 0,
};

export function PlayerController({ onShowConfig }: PlayerControllerProps) {
    const [joystick, setJoystick] = useState(joystickReset);
    const connection = useConnection();
    const containerObserver = useResizeObserver();
    const joystickRef = useRef<SVGGElement>(null);

    // Destructure player
    const { color } = connection.player!;

    // Throttle button handler
    const handleButton = useMemo(() => {
        return _.throttle(
            (button: PlayerButton) => {
                connection.emit('player.server.button', button);
            },
            200,
            {
                leading: true,
                trailing: true,
            },
        );
    }, [connection]);

    const joystickRect = useMemo(() => {
        // Get joystick rect
        return (containerObserver.width && joystickRef.current?.getBoundingClientRect()) || new DOMRect();
    }, [containerObserver.width]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyboard);
        window.addEventListener('keyup', handleKeyboard);

        return () => {
            window.removeEventListener('keydown', handleKeyboard);
            window.removeEventListener('keyup', handleKeyboard);
        };
    }, []);

    useEffect(() => {
        // Emit event on joystick change
        connection.emit('player.server.control', {
            angle: joystick.angle,
            force: joystick.force,
        });
    }, [connection, joystick]);

    function handleKeyboard(e: KeyboardEvent) {
        const keyDown = e.type === 'keydown';

        if (e.key.startsWith('Arrow')) {
            setJoystick(prevJoystick => {
                const newJoystick = {
                    ...prevJoystick,
                };

                if (e.key === 'ArrowUp') {
                    newJoystick.radius = keyDown ? 1 : 0;
                    newJoystick.force = newJoystick.radius;
                } else if (e.key === 'ArrowDown') {
                    newJoystick.radius = keyDown ? -0.3 : 0;
                    newJoystick.force = newJoystick.radius;
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    const amount = e.altKey ? 0.05 : e.shiftKey ? 0.5 : 0.2;
                    const direction = e.key === 'ArrowLeft' ? -1 : 1;
                    newJoystick.angle += direction * amount;
                    newJoystick.radius = keyDown ? 0.3 : 0;
                }

                return newJoystick;
            });
        } else if (keyDown && (e.key === 'a' || e.key === 'b')) {
            handleButton(e.key);
        }
    }

    function handleTouchMove(e: TouchEvent) {
        // Get angle and radius
        const touch = e.touches[0];
        const dX = touch.clientX - joystickRect.x - joystickRect.width / 2;
        const dY = touch.clientY - joystickRect.y - joystickRect.height / 2;
        const angle = Math.atan2(dY, dX);
        const radius = Math.min((Math.sqrt(dX * dX + dY * dY) / (joystickRect.width / 2)) * 100, 60) / 60;

        // Update joystick
        setJoystick({
            angle: _.round(angle, 3),
            force: _.round(Math.max(0, (radius - 0.3) / 0.7), 3),
            radius: _.round(radius, 3),
        });
    }

    function handleTouchEnd() {
        // Reset joystick force
        setJoystick(prevJoystick => ({
            ...prevJoystick,
            radius: 0,
        }));
    }

    return (
        <div className="h-dvh p-8 relative select-none touch-none" ref={containerObserver.ref}>
            <div className="absolute right-2 top-2">
                <button className="h-8 w-8" onClick={onShowConfig}>
                    <Icon size={20} type="settings" />
                </button>
            </div>

            <svg height="100%" viewBox="0 0 400 200" width="100%">
                {/* Joystick */}
                <g
                    ref={joystickRef}
                    onTouchEnd={handleTouchEnd}
                    onTouchMove={handleTouchMove}
                    onTouchStart={handleTouchMove}
                >
                    <circle cx={100} cy={100} fill={color} fillOpacity={0.2} r={99} stroke={color} strokeWidth={1} />
                    <circle cx={100} cy={100} fill="#000000" fillOpacity={0.2} r={60} />
                    <circle
                        cx={joystick.radius * 60 * Math.sin(-joystick.angle + Math.PI / 2) + 100}
                        cy={joystick.radius * 60 * Math.cos(joystick.angle - Math.PI / 2) + 100}
                        fill={color}
                        r={40}
                    />
                </g>

                {/* A button */}
                <g onTouchStart={() => handleButton('a')}>
                    <circle cx={370} cy={70} fill={color} r={30} />
                    <text dominantBaseline="middle" fill="#000000" fontSize={24} textAnchor="middle" x={370} y={70}>
                        A
                    </text>
                </g>

                {/* B button */}
                <g onTouchStart={() => handleButton('b')}>
                    <circle cx={300} cy={130} fill={color} r={30} />
                    <text dominantBaseline="middle" fill="#000000" fontSize={24} textAnchor="middle" x={300} y={130}>
                        B
                    </text>
                </g>
            </svg>
        </div>
    );
}
