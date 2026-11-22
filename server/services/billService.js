const isNonNegativeInteger = (value) =>
    Number.isSafeInteger(value) && value >= 0;

const isNonNegativeNumber = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

const toVnd = (value) => Math.round(value);

function calculateBill({
    monthlyRent,
    electricityOld,
    electricityNew,
    electricityRate,
    waterOld,
    waterNew,
    waterRate,
    serviceFee
}) {
    const readings = { electricityOld, electricityNew, waterOld, waterNew };
    const money = { monthlyRent, electricityRate, waterRate, serviceFee };

    for (const [field, value] of Object.entries(readings)) {
        if (!isNonNegativeInteger(value)) {
            throw new Error(`${field} phải là số nguyên không âm`);
        }
    }

    for (const [field, value] of Object.entries(money)) {
        if (!isNonNegativeNumber(value)) {
            throw new Error(`${field} phải là số không âm`);
        }
    }

    if (electricityNew < electricityOld) {
        throw new Error('Chỉ số điện mới không được nhỏ hơn chỉ số cũ');
    }

    if (waterNew < waterOld) {
        throw new Error('Chỉ số nước mới không được nhỏ hơn chỉ số cũ');
    }

    const electricityUsage = electricityNew - electricityOld;
    const waterUsage = waterNew - waterOld;

    const rentAmount = toVnd(monthlyRent);
    const electricityAmount = toVnd(electricityUsage * electricityRate);
    const waterAmount = toVnd(waterUsage * waterRate);
    const serviceAmount = toVnd(serviceFee);

    const totalAmount =
        rentAmount +
        electricityAmount +
        waterAmount +
        serviceAmount;

    if (![rentAmount, electricityAmount, waterAmount, serviceAmount, totalAmount]
        .every(Number.isSafeInteger)) {
        throw new Error('Số tiền vượt quá giới hạn tính toán an toàn');
    }

    return {
        rentAmount,

        electricity: {
            old: electricityOld,
            new: electricityNew,
            usage: electricityUsage,
            rate: electricityRate,
            amount: electricityAmount
        },

        water: {
            old: waterOld,
            new: waterNew,
            usage: waterUsage,
            rate: waterRate,
            amount: waterAmount
        },

        serviceAmount,
        totalAmount
    };
}

module.exports = { calculateBill };