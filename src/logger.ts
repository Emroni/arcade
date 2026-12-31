import _ from 'lodash';

type ClientType = 'connection' | 'game' | 'player' | 'viewer';
type ServerType = 'player' | 'socket' | 'viewer';

class Logger {
    enabled = process.env.NODE_ENV === 'development';

    clientTypes: Record<ClientType, string> = {
        connection: '#fff700',
        game: '#ae00ff',
        player: '#0099ff',
        viewer: '#aa00aa',
    };

    serverTypes: Record<ServerType, string> = {
        player: '\x1b[36m',
        socket: '\x1b[33m',
        viewer: '\x1b[35m',
    };

    client(type: ClientType, message: string, ...rest: any) {
        // Get color
        const color = this.clientTypes[type];
        if (!this.enabled || !color) {
            return;
        }

        // Log message
        const name = _.upperFirst(type);
        const data = [...rest].filter(item => item !== undefined);
        console.log(`%c[${name}]`, `color: ${color}`, message, ...data);
    }

    server(type: ServerType, message: string, ...rest: any) {
        // Get color
        const color = this.serverTypes[type];
        if (!this.enabled || !color) {
            return;
        }

        // Log message
        const name = _.upperFirst(type);
        const data = [...rest].filter(item => item !== undefined);
        console.log(`${color}[${name}]\x1b[0m`, message, ...data);
    }
}

const logger = new Logger();
export default logger;
