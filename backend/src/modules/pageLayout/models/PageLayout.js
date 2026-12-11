import mongoose from 'mongoose';

const widgetSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: [
      'HeroSlider',
      'MovieRow',
      'ActorList',
      'Banner',
      'SpecialContent',
      'DailySuggestion',
      'CollectionWidget',
      'smart_widget',
    ],
  },
  title: {
    type: String,
    required: true,
  },
  settings: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  order: {
    type: Number,
    required: true,
  },
});

const pageLayoutSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      default: 'homepage',
    },
    widgets: [widgetSchema],
  },
  { timestamps: true }
);

const PageLayout = mongoose.model('PageLayout', pageLayoutSchema);
export default PageLayout;
