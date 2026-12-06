import { Document, Schema, Types, model } from 'mongoose';
import { PEDIDO_ESTADOS, PedidoEstado } from './pedido.state';

export interface PedidoDocument extends Document {
  nota_pedido: number;
  num_pedido: number;
  cliente: string;
  bultos: number;
  logistica: string;
  estado: PedidoEstado;
  createdBy: Types.ObjectId;
  updatedBy: Types.ObjectId | null;
  nota: string | null;
  archivo: Types.ObjectId | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const pedidoSchema = new Schema<PedidoDocument>(
  {
    nota_pedido: { type: Number, required: true, min: 1 },
    num_pedido: { type: Number, required: true, min: 1, index: true },
    cliente: { type: String, required: true, trim: true },
    bultos: { type: Number, required: true, min: 1 },
    logistica: { type: String, required: true, trim: true },
    estado: {
      type: String,
      enum: PEDIDO_ESTADOS,
      required: true,
      default: 'pendiente',
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    nota: { type: String, default: null, trim: true },
    archivo: { type: Schema.Types.ObjectId, ref: 'Storage', default: null, index: true },
    deletedAt: { type: Date, default: null, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

pedidoSchema.index(
  { nota_pedido: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);

export const PedidoModel = model<PedidoDocument>('Pedido', pedidoSchema, 'pedidos');
