import { PlayerScores } from '@/types';
import { BulletData } from './Bullet/Bullet.types';
import { ShipData } from './Ship/Ship.types';

export interface TickData {
    bulletsData: BulletData[];
    scores: PlayerScores;
    shipsData: ShipData[];
}
