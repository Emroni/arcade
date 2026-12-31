import logger from '@/logger';
import { Player, PlayerButtonPayload, PlayerControlPayload } from '@/types';
import * as PIXI from 'pixi.js';
import { CONTAINER_HEIGHT, CONTAINER_WIDTH } from '../constants';
import { Bullet } from './Bullet/Bullet';
import { Ship } from './Ship/Ship';
import { TickData } from './SpaceShooter.types';

export class SpaceShooter {
    background: PIXI.TilingSprite;
    bulletsContainer: PIXI.Container<Bullet>;
    container: PIXI.Container;
    shipsContainer: PIXI.Container<Ship>;
    stage: PIXI.Container;

    active = false;

    constructor(stage: PIXI.Container) {
        logger.client('game', 'SpaceShooter');
        this.stage = stage;

        // Add background
        this.background = new PIXI.TilingSprite();
        this.stage.addChildAt(this.background, 0);
        this.background.anchor.set(0.5);

        // Add container
        this.container = new PIXI.Container();
        this.stage.addChild(this.container);

        // Add bullets container
        this.bulletsContainer = new PIXI.Container<Bullet>();
        this.container.addChild(this.bulletsContainer);

        // Add ships container
        this.shipsContainer = new PIXI.Container<Ship>();
        this.container.addChild(this.shipsContainer);

        // Initialize
        this.init();
    }

    async init() {
        // Load background texture
        const texture = await PIXI.Assets.load('/space.png');
        this.background.texture = texture;
    }

    resize(width: number, height: number) {
        // Get size and position based on smallest side
        const centerX = width / 2;
        const centerY = height / 2;
        const scale = Math.min(width / CONTAINER_WIDTH, height / CONTAINER_HEIGHT);
        const h = CONTAINER_HEIGHT * scale;
        const w = CONTAINER_WIDTH * scale;

        // Resize background
        this.background.position.set(centerX, centerY);
        this.background.height = h;
        this.background.width = w;

        // Resize container
        this.container.scale.set(scale);
        this.container.position.set(centerX - w / 2, centerY - h / 2);
    }

    findBullet = (id: string) => {
        return this.bulletsContainer.children.find(bullet => bullet.label === id) as Bullet | null;
    };

    findShip = (id: string) => {
        return this.shipsContainer.children.find(ship => ship.label === id) as Ship | null;
    };

    updatePlayers = (added: Player[], updated: Player[], removed: Player[]) => {
        // Add ships
        added.forEach(player => {
            const ship = new Ship(player);
            this.shipsContainer.addChild(ship);
        });

        // Update ships
        updated.forEach(player => {
            const ship = this.findShip(player.id);
            ship?.update(player);
        });

        // Remove ships
        removed.forEach(player => {
            const ship = this.findShip(player.id);
            ship?.destroy();
        });
    };

    hostTick = () => {
        // Tick elements
        const bulletsData = this.bulletsContainer.children
            .filter(bullet => bullet.playerId)
            .map(bullet => bullet.tick());
        const shipsData = this.shipsContainer.children.map(ship => ship.tick());
        const scoresMap: Record<string, number> = {};

        // Check collisions
        for (const bullet of this.bulletsContainer.children) {
            // Skip inactive bullets
            if (!bullet.playerId) {
                continue;
            }

            // Check against ships
            for (const ship of this.shipsContainer.children) {
                // Skip dead ships and own bullets
                if (!ship.health || ship.label === bullet.playerId) {
                    continue;
                }

                // Check distance
                const dx = ship.x - bullet.position.x;
                const dy = ship.y - bullet.position.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance > 16) {
                    continue;
                }

                // Hit ship, add score if dead
                if (ship.hit()) {
                    scoresMap[bullet.playerId] = (scoresMap[bullet.playerId] ?? 0) + 1;
                }

                // Reset bullet
                bullet.reset();
                break;
            }
        }

        // Return tick data
        return {
            bulletsData,
            scores: Object.entries(scoresMap),
            shipsData,
        };
    };

    hostPlayerButton = (payload: PlayerButtonPayload) => {
        // Get ship
        const ship = this.shipsContainer.children.find(s => s.label === payload.id);
        if (!ship) {
            return;
        }

        // Find existing bullet or create new one
        let bullet = this.bulletsContainer.children.find(b => !b.playerId);
        if (!bullet) {
            bullet = new Bullet();
            this.bulletsContainer.addChild(bullet);
        }
        bullet.fire(ship);
    };

    hostPlayerControl = (payload: PlayerControlPayload) => {
        const ship = this.shipsContainer.getChildByLabel(payload.id) as Ship | null;
        ship?.control(payload);
    };

    viewerGameTick = (tickData: TickData) => {
        // Set bullets
        tickData.bulletsData.forEach((bulletData, index) => {
            let bullet = this.bulletsContainer.children[index];
            if (!bullet) {
                bullet = new Bullet();
                this.bulletsContainer.addChild(bullet);
            }
            bullet.set(bulletData);
        });

        // Reset unused bullets
        if (this.bulletsContainer.children.length > tickData.bulletsData.length) {
            this.bulletsContainer.children.slice(tickData.bulletsData.length).forEach(bullet => bullet.reset());
        }

        // Set ships
        tickData.shipsData.forEach(shipData => {
            const ship = this.shipsContainer.getChildByLabel(shipData.id) as Ship | null;
            ship?.set(shipData);
        });
    };
}
