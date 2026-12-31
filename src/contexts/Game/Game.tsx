'use client';
import { SpaceShooter } from '@/games/SpaceShooter/SpaceShooter';
import { Player, PlayerButtonPayload, PlayerControlPayload } from '@/types';
import _ from 'lodash';
import * as PIXI from 'pixi.js';
import { Component, createContext, useContext } from 'react';
import { withConnection } from '../Connection/Connection';
import { compose } from '../utils';
import { GameProviderProps, GameState } from './Game.types';

export const GameContext = createContext<GameState>({} as GameState);

export const useGame = () => useContext(GameContext);

class Game extends Component<GameProviderProps, GameState> {
    app: PIXI.Application;

    active = false;
    game: SpaceShooter | null = null;

    constructor(props: GameProviderProps) {
        super(props);

        // Create app
        this.app = new PIXI.Application();

        // Initialize state
        this.state = {
            canvas: null,
            mountCanvas: this.mountCanvas,
        };
    }

    componentDidMount = async () => {
        const { connection } = this.props;

        // Initialize app
        await this.app.init();

        // Update state
        this.setState({
            canvas: this.app.canvas,
        });

        // Add listeners
        connection.on('server.host.player.button', this.handleHostPlayerButton);
        connection.on('server.host.player.control', this.handleHostPlayerControl);
        connection.on('server.viewer.game.tick', this.handleViewerGameTick);
        window.addEventListener('resize', this.handleResize);

        // Mark as ready
        connection.emit('viewer.server.ready');
    };

    componentWillUnmount() {
        const { connection } = this.props;

        // Remove listeners
        connection.off('server.host.player.button', this.handleHostPlayerButton);
        connection.off('server.host.player.control', this.handleHostPlayerControl);
        connection.off('server.viewer.game.tick', this.handleViewerGameTick);
        window.removeEventListener('resize', this.handleResize);
    }

    componentDidUpdate(prevProps: Readonly<GameProviderProps>) {
        const { connection } = this.props;

        // Start game loop if host
        if (!this.active && this.app.ticker && connection.host) {
            this.active = true;
            this.app.ticker.minFPS = 20;
            this.app.ticker.maxFPS = 30;
            this.app.ticker.add(this.hostTick);
        }

        // Create game
        if (this.props.connection.role === 'viewer' && !this.game) {
            this.game = new SpaceShooter(this.app.stage);
        }

        // Update players
        if (connection.players !== prevProps.connection.players) {
            this.updatePlayers(prevProps.connection.players, connection.players);
        }
    }

    mountCanvas = (container: HTMLDivElement) => {
        container.appendChild(this.app.canvas);
        this.app.resizeTo = container;
        this.handleResize();
    };

    handleResize = () => {
        this.game?.resize(this.app.canvas.width, this.app.canvas.height);
    };

    updatePlayers = (prevPlayers: Player[], nextPlayers: Player[]) => {
        const addedPlayers = nextPlayers.filter(player => !prevPlayers.some(p => p.id === player.id));
        const removedPlayers = prevPlayers.filter(player => !nextPlayers.some(p => p.id === player.id));
        const updatedPlayers = nextPlayers.filter(player => {
            const prevPlayer = prevPlayers.find(p => p.id === player.id);
            return prevPlayer && !_.isEqual(player, prevPlayer);
        });
        this.game?.updatePlayers(addedPlayers, updatedPlayers, removedPlayers);
    };

    hostTick = () => {
        if (!this.game) {
            return;
        }

        const { connection } = this.props;
        const { scores, ...tickData } = this.game.hostTick();
        connection.emit('host.server.game.tick', tickData);

        scores?.forEach(([playerId, amount]) => {
            connection.updatePlayerScore(playerId, amount);
        });
    };

    handleHostPlayerButton = (payload: PlayerButtonPayload) => {
        this.game?.hostPlayerButton(payload);
    };

    handleHostPlayerControl = (payload: PlayerControlPayload) => {
        this.game?.hostPlayerControl(payload);
    };

    handleViewerGameTick = (tickData: any) => {
        if (this.game && tickData) {
            this.game.viewerGameTick(tickData);
        }
    };

    render() {
        return <GameContext.Provider value={this.state}>{this.props.children}</GameContext.Provider>;
    }
}

export const GameProvider = compose(withConnection)(Game);
