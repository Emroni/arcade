import logger from '@/logger';
import next from 'next';
import { createServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { GameTick } from './game/types';
import {
    Player,
    PlayerButton,
    PlayerButtonPayload,
    PlayerControlPayload,
    PlayerData,
    ViewerSyncPayload,
} from './types';

// Configuration
const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = 3005;

const app = next({ dev, hostname, port, dir: process.cwd() });
const handler = app.getRequestHandler();

app.prepare().then(() => {
    // Properties
    let gameTick: GameTick | null = null;
    const players: Map<string, Player> = new Map();

    // Create server
    const httpServer = createServer((req, res) => {
        // Let Socket.IO handle /socket.io requests without Next.js trailing-slash redirects
        if (req.url?.startsWith('/socket.io')) {
            return;
        }

        handler(req, res);
    });
    const io = new Server(httpServer);

    httpServer
        .once('error', err => {
            console.error(err);
            process.exit(1);
        })
        .listen(port, () => {
            logger.server('socket', `Ready on http://${hostname}:${port}`);
        });

    // Handle connections
    io.on('connection', socket => {
        // Get role
        const role = socket.handshake.query.role as string;
        if (role !== 'player' && role !== 'viewer') {
            logger.server('socket', `[${socket.id}] Invalid role '${role}'`);
            socket.disconnect(true);
            return;
        }

        // Join role room
        logger.server(role, `[${socket.id}] Connected`);
        socket.join(role);
        pickHost();
        syncViewers();

        // Handle disconnect
        socket.on('disconnect', () => {
            logger.server(role, `[${socket.id}] Disconnected`);

            // Handle role
            if (role === 'player') {
                players.delete(socket.id);
            } else if (role === 'viewer') {
                pickHost();
            }

            // Sync viewers
            syncViewers();
        });

        // Player
        if (role === 'player') {
            socket.on('player.server.add', player => handlePlayerAdd(socket, player));
            socket.on('player.server.button', button => handlePlayerButton(socket, button));
            socket.on('player.server.control', data => handlePlayerControl(socket, data));
            socket.on('player.server.update', data => handlePlayerUpdate(socket, data));
        }

        // Viewer and host
        if (role === 'viewer') {
            // Host
            socket.on('host.server.game.tick', handleHostGameTick);
            socket.on('host.server.player.update', data => handleHostPlayerUpdate(data));

            // Viewer
            socket.on('viewer.server.ready', () => handleViewerReady(socket));
        }
    });

    // Host
    function pickHost() {
        // Check current host
        const hostRoom = io.sockets.adapter.rooms.get('host');
        if (hostRoom?.size) {
            return;
        }

        // Pick new host from viewers
        const viewerRoom = io.sockets.adapter.rooms.get('viewer');
        const viewerIds = viewerRoom ? Array.from(viewerRoom) : [];
        const newHostId = viewerIds?.[0];
        const newHostSocket = io.sockets.sockets.get(newHostId);
        if (newHostSocket) {
            newHostSocket.join('host');
            newHostSocket.emit('server.host.set', gameTick);
            logger.server('viewer', `[${newHostId}] Set as new host`);
        }
    }

    // Host
    function handleHostGameTick(data: GameTick) {
        gameTick = data;
        io.to('viewer').except('host').emit('server.viewer.game.tick', data);
    }

    function handleHostPlayerUpdate(data: PlayerData) {
        updatePlayer(data.id!, data);
        syncViewers();
    }

    // Players
    function handlePlayerAdd(socket: Socket, player: Player) {
        players.set(socket.id, player);
        syncViewers();
    }

    function handlePlayerButton(socket: Socket, button: PlayerButton) {
        const payload: PlayerButtonPayload = {
            button,
            id: socket.id,
        };
        io.to('host').emit('server.host.player.button', payload);
    }

    function handlePlayerControl(socket: Socket, data: PlayerControlPayload) {
        io.to('host').emit('server.host.player.control', {
            ...data,
            id: socket.id,
        });
    }

    function handlePlayerUpdate(socket: Socket, data: PlayerData) {
        updatePlayer(socket.id, data);
        syncViewers();
    }

    function updatePlayer(id: string, data: PlayerData) {
        // Get player
        const player = players.get(id);
        if (!player) {
            return;
        }

        // Update player
        players.set(id, {
            ...player,
            ...data,
        });
    }

    // Viewers
    function syncViewers() {
        const payload: ViewerSyncPayload = {
            players: Array.from(players.values()),
            viewers: io.sockets.adapter.rooms.get('viewer')?.size || 0,
        };
        io.to('viewer').emit('server.viewer.sync', payload);
    }

    function handleViewerReady(socket: Socket) {
        if (gameTick) {
            socket.emit('server.viewer.game.tick', gameTick);
        }
    }
});
