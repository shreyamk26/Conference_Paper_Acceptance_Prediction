from sentence_transformers import SentenceTransformer

class ModelSingleton:
    _instance = None
    _model = None

    def __init__(self):
        if ModelSingleton._instance is not None:
            raise Exception("This class is a singleton! Use get_instance() instead.")
        ModelSingleton._instance = self

    @staticmethod
    def get_instance():
        if ModelSingleton._instance is None:
            ModelSingleton._instance = ModelSingleton()
        return ModelSingleton._instance

    def get_model(self):
        if self._model is None:
            print("Loading SciBERT model...")
            try:
                self._model = SentenceTransformer("allenai/scibert_scivocab_uncased")
                print("SciBERT model loaded successfully")
            except Exception as e:
                print(f"Error loading SciBERT model: {str(e)}")
                raise
        return self._model