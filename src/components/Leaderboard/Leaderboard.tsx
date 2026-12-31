'use client';
import { useConnection } from '@/contexts/Connection/Connection';

export function Leaderboard() {
    const connection = useConnection();

    const players = connection.players.toSorted((a, b) => b.score - a.score);

    return (
        <table className="w-full">
            <tbody>
                {players.map((player, index) => (
                    <tr key={player.id} style={{ color: player.color }}>
                        <td className="text-right">{index + 1}.</td>
                        <td className="px-2">{player.name}</td>
                        <td className="text-right">{player.score}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
