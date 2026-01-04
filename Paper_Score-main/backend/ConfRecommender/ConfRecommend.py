from sentence_transformers import SentenceTransformer, util
from PaperGrading.feature_extraction import FeatureExtractor
from shared.model_singleton import ModelSingleton
import pathlib

class ConfRecommender:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ConfRecommender, cls).__new__(cls)
            # Get the shared model instance
            model_singleton = ModelSingleton.get_instance()
            cls._model = model_singleton.get_model()
        return cls._instance

    def __init__(self):
        if not hasattr(self, 'initialized'):
            self.sen_model = self._model
            self.cfp_data = {
            "ICLR": "This conference provides a premier venue for research in machine learning, centering on the theme of learning useful representations from data. We solicit high-quality submissions on all aspects of representation learning, including unsupervised, self-supervised, semi-supervised, and supervised approaches. We are interested in core machine learning methodologies such as transfer learning, meta-learning, reinforcement learning, metric learning, probabilistic methods (including Bayesian and variational techniques), generative modeling, causal reasoning, optimization, and learning theory. The conference covers representation learning across diverse data types like computer vision, audio, and language, as well as structured data like graphs and manifolds. Furthermore, we encourage submissions addressing crucial societal considerations (fairness, safety, privacy), interpretability and visualization, datasets and benchmarks, and infrastructure development. Applications of representation learning and general machine learning are welcome, especially in areas like robotics, neuroscience, cognitive science, and the physical sciences, along with work on neurosymbolic and hybrid AI systems.",
            "NeurIPS": "conference for researchers in machine learning and related fields, including neuroscience, statistics, computer vision, NLP, and various sciences. We invite submissions on novel research, encompassing core deep learning advancements (architectures, generative models, LLMs), general machine learning techniques, optimization, probabilistic methods, reinforcement learning, and foundational theory. The conference also covers practical applications (vision, language, audio, Creative AI), ML for sciences, connections to neuroscience and cognitive science, evaluation methodologies, essential infrastructure, and the critical social and economic aspects of ML (fairness, interpretability, safety, privacy). As the field evolves, we welcome interdisciplinary work and insightful analyses of existing methods that extend beyond their original scope.",
            "ACL": "This conference covers a wide range of topics in Natural Language Processing and computational linguistics. We invite submissions on core language understanding and generation, including areas like Semantics, Syntax, Discourse, Generation, Translation, Summarization, Question Answering, Dialogue Systems, and Speech Processing. Foundational research in Machine Learning for NLP is central, particularly Language Modeling, Interpretability, and Efficient/Low-Resource Methods. We strongly encourage work exploring the connections between language and other fields, such as Multimodality, Multilinguality, Cognitive Science, Computational Social Science, and practical NLP Applications. Critical considerations like Ethics, Bias, Fairness, Resources, Evaluation, and Human-Centered NLP are key themes. This edition also features a Special Theme on the Generalization of NLP Models. We welcome original contributions advancing the state-of-the-art across these diverse areas.",
            "ICML": "This conference seeks submissions on all aspects of machine learning, from foundational theory to practical applications. Core areas include General Machine Learning (supervised, unsupervised, self-supervised, active learning, etc.), Deep Learning (architectures, generative models), Reinforcement Learning (control, planning, robotics), Optimization (convex, non-convex, stochastic), Probabilistic Methods (Bayesian, graphical models), and Theory of Machine Learning (statistical learning, game theory). We emphasize the importance of Trustworthy Machine Learning (causality, fairness, interpretability, privacy, robustness, safety) and rigorous Evaluation. Contributions related to Machine Learning Systems (scalability, hardware, libraries) and innovative Application-Driven Machine Learning targeting domains like healthcare, sciences, and sustainability are highly encouraged."
        }
        for _, key in enumerate(self.cfp_data.keys()):
            self.cfp_data[key] = self.sen_model.encode(self.cfp_data[key], convert_to_tensor=True)
        self.abstract_content = ""

    def get_abstract_content(self, path):
        pdf_path = pathlib.Path(path)

        try:
            feat_extract = FeatureExtractor(document_name=pdf_path, sen_model=self.sen_model)
            abstract_content = feat_extract.section_wise_content[0]["section_content"]
            self.abstract_content = abstract_content
        except Exception as e:
            print(f"Could not open or process {pdf_path.name}. Error: {e}")
        print("-" * 20)

    def get_recommend_scores(self):
        if self.abstract_content == "":
            print("ERR: Abstract not extracted!")
            return
        abstract_vector = self.sen_model.encode(self.abstract_content, convert_to_tensor=True)
        return {
            "ICLR Suggestion Score": float(util.cos_sim(self.cfp_data["ICLR"], abstract_vector)[0]),
            "NeurIPS Suggestion Score": float(util.cos_sim(self.cfp_data["NeurIPS"], abstract_vector)[0]),
            "ACL Suggestion Score": float(util.cos_sim(self.cfp_data["ACL"], abstract_vector)[0]),
            "ICML": float(util.cos_sim(self.cfp_data["ICML"], abstract_vector)[0])
        }

if __name__ == "__main__":
    ConfRecommender()