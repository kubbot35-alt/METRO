import type * as THREE from 'three';
import {
  createOrganicSeatedPassengerGeometry,
  createOrganicStandingPassengerGeometry,
} from '../shared/sculptedInteriorAndHumanGeo';

export function createSeatedSilhouetteGeometry(): THREE.BufferGeometry {
  return createOrganicSeatedPassengerGeometry();
}

export function createStandingSilhouetteGeometry(): THREE.BufferGeometry {
  return createOrganicStandingPassengerGeometry();
}
