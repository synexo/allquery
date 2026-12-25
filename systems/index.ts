/**
 * Every system the game runs with. Adding a system = add its file and one
 * line here. Never remove a system that has shipped; retire its verbs instead.
 */
import type { System } from '../engine/systems.js';
import { coreSystem } from './core.js';
import { actionsSystem } from './actions.js';
import { guideSystem } from './guide.js';
import { survivalSystem } from './survival.js';
import { combatSystem } from './combat.js';
import { gearSystem } from './gear.js';
import { craftSystem } from './craft.js';
import { townSystem } from './town.js';
import { questsSystem } from './quests.js';
import { societySystem } from './society.js';
import { powersSystem } from './powers.js';
import { loreSystem } from './lore.js';
import { identitySystem } from './identity.js';
import { alchemySystem } from './alchemy.js';
import { changesSystem } from './changes.js';
import { bondsSystem } from './bonds.js';
import { throneSystem } from './throne.js';
import { buildingSystem } from './building.js';
import { farmingSystem } from './farming.js';
import { transportSystem } from './transport.js';
import { ecologySystem } from './ecology.js';
import { looksSystem } from './looks.js';
import { machinesSystem } from './machines.js';
import { financeSystem } from './finance.js';
import { warSystem } from './war.js';
import { legendsSystem } from './legends.js';
import { eventsSystem } from './events.js';
import { prophecySystem } from './prophecy.js';
import { earnSystem } from './earn.js';
import { honoursSystem } from './honours.js';
import { householdSystem } from './household.js';
import { destinySystem } from './destiny.js';
import { groupSystem } from './group.js';
import { armiesSystem } from './armies.js';
import { talkSystem } from './talk.js';
import { fellowshipSystem } from './fellowship.js';
import { pvpSystem } from './pvp.js';
import { upkeepSystem } from './upkeep.js';
import { agingSystem } from './aging.js';
import { breedingSystem } from './breeding.js';
import { bindingsSystem } from './bindings.js';
import { vesselsSystem } from './vessels.js';
import { productionSystem } from './production.js';
import { dungeonsSystem } from './dungeons.js';
import { homesSystem } from './homes.js';
import { freightSystem } from './freight.js';
import { wildSystem } from './wild.js';
import { circuitSystem } from './circuit.js';
import { actsSystem } from './acts.js';
import { onwardSystem } from './onward.js';
import { scenesSystem } from './scenes.js';
import { castSystem } from './cast.js';

export const systems: System[] = [coreSystem, actionsSystem, guideSystem, survivalSystem, combatSystem, gearSystem, craftSystem, townSystem, questsSystem, societySystem, powersSystem, loreSystem, identitySystem, bondsSystem, throneSystem, alchemySystem, changesSystem, buildingSystem, farmingSystem, transportSystem, ecologySystem, looksSystem, productionSystem, machinesSystem, financeSystem, warSystem, vesselsSystem, breedingSystem, bindingsSystem, agingSystem, legendsSystem, prophecySystem, talkSystem, fellowshipSystem, pvpSystem, upkeepSystem, dungeonsSystem, earnSystem, honoursSystem, groupSystem, armiesSystem, homesSystem, freightSystem, wildSystem, householdSystem, destinySystem, eventsSystem, circuitSystem, actsSystem, onwardSystem, scenesSystem, castSystem];
