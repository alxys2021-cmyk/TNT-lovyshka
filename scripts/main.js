import { world, system, ItemStack } from "@minecraft/server";

// ==================== 1. ПРИВЕТСТВИЕ ====================
world.afterEvents.playerSpawn.subscribe((eventData) => {
    if (eventData.initialSpawn) {
        eventData.player.sendMessage("§a[Система] Мод «ТНТ Ловушка» загружен!");
        eventData.player.sendMessage("§eКрафт: положи Алмаз, Золото, ТНТ, Редстоун и поставь ЛЮБОЙ блок!");
        eventData.player.sendMessage("§eУ ловушки 2 использования. При установке даёт Огнестойкость (30с) и Регенерацию (10с).");
    }
});

// ==================== 2. КРАФТ ПРИ ПОСТАНОВКЕ БЛОКА ====================
world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
    const player = eventData.player;
    const block = eventData.block;

    // Если игрок ставит уже готовую ловушку (ТНТ) — пропускаем крафт
    if (block.typeId === "minecraft:tnt") return;

    const inv = player.getComponent("inventory").container;
    let hasDiamond = false, hasGold = false, hasTnt = false, hasRedstone = false;

    for (let i = 0; i < inv.size; i++) {
        const item = inv.getItem(i);
        if (!item) continue;
        if (item.typeId === "minecraft:diamond") hasDiamond = true;
        if (item.typeId === "minecraft:gold_ingot") hasGold = true;
        if (item.typeId === "minecraft:tnt") hasTnt = true;
        if (item.typeId === "minecraft:redstone") hasRedstone = true;
    }

    if (hasDiamond && hasGold && hasTnt && hasRedstone) {
        removeItemById(inv, "minecraft:diamond", 1);
        removeItemById(inv, "minecraft:gold_ingot", 1);
        removeItemById(inv, "minecraft:tnt", 1);
        removeItemById(inv, "minecraft:redstone", 1);

        giveTntTrap(player, 2, inv);
        player.sendMessage("§a[Крафт] Успешно! Ты скрафтил «ТНТ Ловушку» (2 использования).");
    }
});

// ==================== 3. УСТАНОВКА ЛОВУШКИ ====================
world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
    const player = eventData.player;
    const block = eventData.block;
    const item = player.getComponent("inventory").container.getItem(player.selectedSlotIndex);

    if (block.typeId !== "minecraft:tnt" || !item) return;

    let lore = [];
    try { lore = item.getLore() || []; } catch (e) {}

    const isCrafted = lore.some(line => line.includes("crafted_tnt_trap"));
    if (!isCrafted) return; // Обычный ТНТ — игнорируем

    let uses = 2;
    for (const line of lore) {
        const match = line.match(/uses:(\d+)/);
        if (match) uses = parseInt(match[1]);
    }

    const inv = player.getComponent("inventory").container;
    const slot = player.selectedSlotIndex;

    // 1. Убираем 1 предмет из инвентаря (защита от дюпа)
    const currentItem = inv.getItem(slot);
    if (currentItem) {
        if (currentItem.amount > 1) {
            currentItem.amount -= 1;
            inv.setItem(slot, currentItem);
        } else {
            inv.setItem(slot, undefined);
        }
    }

    // 2. Строим ловушку: ТНТ уже на месте (его поставил игрок), ставим редстоун-факел рядом
    const loc = block.location;
    const dim = player.dimension;

    // Ставим редстоун-факел сбоку от ТНТ (например, на востоке)
    const sideBlock = dim.getBlock({ x: loc.x + 1, y: loc.y, z: loc.z });
    if (sideBlock && sideBlock.typeId === "minecraft:air") {
        sideBlock.setType("minecraft:redstone_torch");
    } else {
        // Если сбоку занято, пробуем с другой стороны
        const sideBlock2 = dim.getBlock({ x: loc.x - 1, y: loc.y, z: loc.z });
        if (sideBlock2 && sideBlock2.typeId === "minecraft:air") {
            sideBlock2.setType("minecraft:redstone_torch");
        }
    }

    // 3. Выдаём эффекты установщику (чтобы не умер от взрыва)
    player.addEffect("fire_resistance", 600, { amplifier: 0 }); // Огнестойкость 30 сек
    player.addEffect("regeneration", 200, { amplifier: 0 });    // Регенерация 10 сек

    player.sendMessage("§c[ТНТ Ловушка] Установлена! Редстоун-факел активирует ТНТ. Огнестойкость (30с) и Регенерация (10с) выданы.");
    world.sendMessage(`§c[ТНТ Ловушка] §e${player.name} установил ловушку! Берегитесь!`);

    // 4. Обновляем заряды
    const newUses = uses - 1;
    if (newUses > 0) {
        giveTntTrap(player, newUses, inv);
        player.sendMessage(`§c[ТНТ Ловушка] Осталось использований: §e${newUses}`);
    } else {
        player.sendMessage("§c[ТНТ Ловушка] Это было последнее использование!");
    }
});

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function giveTntTrap(player, uses, inv) {
    const trap = new ItemStack("minecraft:tnt", 1);
    trap.nameTag = "§cТНТ Ловушка";
    trap.setLore([
        "§7Поставь на землю, чтобы установить ловушку!",
        `§eИспользований: ${uses}`,
        "§0crafted_tnt_trap",
        `§0uses:${uses}`
    ]);

    try {
        inv.addItem(trap);
    } catch (e) {
        player.dimension.spawnItem(trap, player.location);
        player.sendMessage("§e[ТНТ Ловушка] Инвентарь полон, предмет выпал на землю.");
    }
}

function removeItemById(inventory, typeId, amount) {
    for (let i = 0; i < inventory.size; i++) {
        const item = inventory.getItem(i);
        if (item && item.typeId === typeId) {
            if (item.amount > amount) {
                item.amount -= amount;
                inventory.setItem(i, item);
            } else {
                inventory.setItem(i, undefined);
            }
            return;
        }
    }
}
